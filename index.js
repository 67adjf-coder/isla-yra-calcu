const { 
    Client, 
    GatewayIntentBits, 
    SlashCommandBuilder, 
    REST, 
    Routes, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    EmbedBuilder, 
    MessageFlags 
} = require('discord.js');
const express = require('express');
require('dotenv').config();

// ==========================================
// 1. CONFIGURATION & WEB SERVER SETUP
// ==========================================
const app = express();
const PORT = process.env.PORT || 10000;

app.get('/', (req, res) => res.send('Coastal Cart Bot is online.'));
app.listen(PORT, '0.0.0.0', () => console.log(`Web server listening on port ${PORT}`));

const STAFF_ROLE_ID = '1533372358755221566';
const NO_VOUCH_ROLE_ID = '1557329338943283240';
const VOUCH_CHANNEL_ID = '1507271897962778706';
const VOUCH_CHANNEL_URL = 'https://discord.com/channels/1507214174084927498/1507271897962778706';
const RESELLER_PRICELIST_CHANNEL_ID = '1534188385739083957';
const PASTEL_BLUE = 0xAEC6CF;

// Active tracking stores
const activeVouches = new Map();
const processedInteractions = new Set();

// Catalogue store: Map<normalizedItemKey, { itemName, origPrice, stock, updatedAt }>
const catalogueStore = new Map();

// Helper to generate a random unique 6-character alphanumeric code
function generateUniqueVouchCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    do {
        code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    } while (activeVouches.has(code));
    return code;
}

// Item name normalization & matching helpers (handles apostrophes like "reyna's leer")
function normalizeItemKey(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[’']/g, "'")
        .replace(/[^a-z0-9'\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function looseMatchItem(text, query) {
    const cleanText = normalizeItemKey(text);
    const cleanQuery = normalizeItemKey(query);
    if (!cleanQuery) return false;
    if (cleanText.includes(cleanQuery)) return true;

    const noApostropheText = cleanText.replace(/'/g, '');
    const noApostropheQuery = cleanQuery.replace(/'/g, '');
    return noApostropheText.includes(noApostropheQuery);
}

function getCatalogueEntry(itemName) {
    const key = normalizeItemKey(itemName);
    return (
        catalogueStore.get(key) || {
            itemName: itemName.trim(),
            origPrice: 'N/A',
            stock: 0,
            updatedAt: null,
        }
    );
}

function upsertCatalogueEntry({ itemName, origPrice, stock }) {
    const cleanName = itemName.trim();
    const key = normalizeItemKey(cleanName);
    const existing = catalogueStore.get(key);

    const nextEntry = {
        itemName: cleanName,
        origPrice:
            origPrice !== undefined && origPrice !== null
                ? String(origPrice).replace(/^[₱₽]\s*/, '').trim()
                : (existing ? existing.origPrice : 'N/A'),
        stock:
            stock !== undefined && stock !== null
                ? Math.max(0, Number(stock) || 0)
                : (existing ? existing.stock : 0),
        updatedAt: new Date().toISOString(),
    };

    catalogueStore.set(key, nextEntry);
    return nextEntry;
}

async function fetchResellerPrice(client, itemQuery) {
    const channel = await client.channels.fetch(RESELLER_PRICELIST_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased()) {
        return 'N/A';
    }

    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    if (!messages) {
        return 'N/A';
    }

    const sortedMessages = [...messages.values()].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    const escapedQuery = itemQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    for (const msg of sortedMessages) {
        const lines = (msg.content || '').split(/\r?\n/);

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (looseMatchItem(line, itemQuery)) {
                const candidates = [line, lines[i + 1] || ''];
                for (const candidate of candidates) {
                    const withoutItemName = candidate.replace(new RegExp(escapedQuery, 'gi'), '');
                    const priceMatch = withoutItemName.match(/(?:rs|reseller)?\s*[:\-–]?\s*[₱₽$]?\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
                    if (priceMatch) {
                        return priceMatch[1];
                    }
                }
            }
        }
    }

    return 'N/A';
}

function formatCatalogueLayout({ origPrice, rsPrice, itemName, stock }) {
    const cleanOrig = String(origPrice || 'N/A').replace(/^[₱₽]\s*/, '').trim();
    const cleanRs = String(rsPrice || 'N/A').replace(/^[₱₽]\s*/, '').trim();
    const stockText = stock > 0 ? `${stock}` : `0 (out of stock)`;

    return `_ _
>       <:020:1556597875499081778>   ** shop catalogue **   

-# _ _      \` orig price :\`  <:glow_dots:1560696020852019310>   ** ₽ ${cleanOrig} **
-# _ _      \` rs   price :\`  <:glow_dots:1560696020852019310>   ** ₽ ${cleanRs} **
-# _ _      \` item  name :\`  <:glow_dots:1560696020852019310>  ** ${itemName}**
-# _ _               <:dd_03:1556525798972981298>  stocks available: **${stockText}**
_ _`;
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

// ==========================================
// 2. SLASH COMMAND DEFINITIONS & REGISTRATION
// ==========================================
const commands = [
    new SlashCommandBuilder()
        .setName('vouch')
        .setDescription('Create a vouch timer and requirement for a buyer')
        .addUserOption(opt => opt.setName('buyer').setDescription('Select the buyer').setRequired(true)),

    new SlashCommandBuilder()
        .setName('pay')
        .setDescription('Send a payment requirement embed with GCash details and QR code')
        .addNumberOption(option =>
            option.setName('price')
                .setDescription('The total amount to pay')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('calcu')
        .setDescription('Calculate numbers with support for k, m, square root, and Roblox tax (ct/nct)')
        .addStringOption(option =>
            option.setName('expression')
                .setDescription('Enter math expression (e.g., 1.5k + 500, sqrt(16), 100ct, or 100nct)')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('roblox-calcu')
        .setDescription('Calculate Roblox purchase totals based on method, rate per 100 rbx, and amount')
        .addStringOption(option =>
            option.setName('method')
                .setDescription('Select the purchase method')
                .setRequired(true)
                .addChoices(
                    { name: 'Via Plus', value: 'via plus' },
                    { name: 'Gamepass', value: 'gamepass' },
                    { name: 'Payout', value: 'payout' },
                    { name: 'Gifting', value: 'gifting' }
                )
        )
        .addNumberOption(option =>
            option.setName('rate')
                .setDescription('Rate in PHP per 100 Robux (e.g., 60)')
                .setRequired(true)
        )
        .addNumberOption(option =>
            option.setName('amount')
                .setDescription('Total amount of Robux needed by the buyer (e.g., 2000)')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('search-catalogue')
        .setDescription('Check an item\'s original/Discord price, reseller price, and available stocks')
        .addStringOption(option =>
            option.setName('item')
                .setDescription('Item name to search (e.g., reyna\'s leer)')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    new SlashCommandBuilder()
        .setName('toggle-stocks')
        .setDescription('Update available stock count for an item and display the shop catalogue')
        .addStringOption(option =>
            option.setName('item')
                .setDescription('Item name')
                .setRequired(true)
                .setAutocomplete(true)
        )
        .addIntegerOption(option =>
            option.setName('stock')
                .setDescription('Number of stocks available (0 if out of stock)')
                .setRequired(true)
                .setMinValue(0)
        ),

    new SlashCommandBuilder()
        .setName('set-orig-price')
        .setDescription('Set or update the Discord / in-app / in-game original price for an item')
        .addStringOption(option =>
            option.setName('item')
                .setDescription('Item name (e.g., reyna\'s leer)')
                .setRequired(true)
                .setAutocomplete(true)
        )
        .addStringOption(option =>
            option.setName('price')
                .setDescription('Original / Discord price (e.g., 100)')
                .setRequired(true)
        )
].map(cmd => cmd.toJSON());

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    client.user.setActivity('vouch within 12 hours !', { type: 3 });
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    try {
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: commands }
        );
        console.log('Slash commands registered successfully!');
    } catch (error) {
        console.error('Error registering commands:', error);
    }
});

// ==========================================
// 3. EVENT LISTENERS (VOUCH AUTO-DETECTION & VALIDATION)
// ==========================================
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    // Monitor the designated vouch channel
    if (message.channel.id === VOUCH_CHANNEL_ID) {
        const content = message.content;

        // Check if any active vouch code exists in this message
        let matchedVouchCode = null;
        for (const [vouchCode, vouchData] of activeVouches.entries()) {
            if (!vouchData.fulfilled && content.includes(vouchCode)) {
                matchedVouchCode = vouchCode;
                break;
            }
        }

        if (matchedVouchCode) {
            const vouchData = activeVouches.get(matchedVouchCode);

            // Verify if the message author matches the target buyer
            if (message.author.id === vouchData.buyerId) {
                vouchData.fulfilled = true;
                try {
                    await message.react('<a:a009_bluebow1491899840941129808:1555584862511956129>');
                    await message.react('<:001:1568197288608665701>');
                } catch (e) {
                    console.error('Failed to react to vouch message:', e);
                }
                activeVouches.delete(matchedVouchCode);
            }
        } else {
            for (const [vouchCode, vouchData] of activeVouches.entries()) {
                if (!vouchData.fulfilled && message.author.id === vouchData.buyerId) {
                    try {
                        await message.react('<:proc:1556231449055862824>');
                        await message.react('<a:spiral:1555857356082909315>');
                    } catch (err) {}

                    const channelButton = new ButtonBuilder()
                        .setLabel('go to vouch channel')
                        .setStyle(ButtonStyle.Link)
                        .setURL(VOUCH_CHANNEL_URL);

                    const row = new ActionRowBuilder().addComponents(channelButton);

                    const penaltyMessage = 
`_ _
     ur wɑrrɑntιe's voιded <:022:1567870763246161940> 
     you cɑnnot  creɑte ɑ  tix
     for 24 hours;  temp  bɑn.
_ _`;

                    const penaltyEmbed = new EmbedBuilder()
                        .setColor(PASTEL_BLUE)
                        .setDescription(penaltyMessage);

                    await message.channel.send({ 
                        content: `<@${vouchData.buyerId}>`, 
                        embeds: [penaltyEmbed],
                        components: [row]
                    });

                    try {
                        await message.author.send({ 
                            embeds: [penaltyEmbed],
                            components: [row]
                        });
                    } catch (dmErr) {}

                    try {
                        const member = await message.guild.members.fetch(vouchData.buyerId).catch(() => null);
                        if (member) {
                            await member.roles.add(NO_VOUCH_ROLE_ID);
                            setTimeout(async () => {
                                await member.roles.remove(NO_VOUCH_ROLE_ID).catch(() => {});
                            }, 24 * 60 * 60 * 1000);
                        }
                    } catch (roleErr) {}

                    activeVouches.delete(vouchCode);
                    break;
                }
            }
        }
    }
});

// ==========================================
// 4. CENTRAL INTERACTION ROUTER
// ==========================================
client.on('interactionCreate', async (interaction) => {
    if (interaction.isAutocomplete()) {
        if (['search-catalogue', 'toggle-stocks', 'set-orig-price'].includes(interaction.commandName)) {
            try {
                const focused = interaction.options.getFocused() || '';
                const matches = [...catalogueStore.values()]
                    .filter(entry => looseMatchItem(entry.itemName, focused))
                    .slice(0, 25);

                await interaction.respond(
                    matches.map(entry => ({
                        name: `${entry.itemName} (${entry.stock} stock • orig ₽${entry.origPrice})`.slice(0, 100),
                        value: entry.itemName.slice(0, 100),
                    }))
                );
            } catch (err) {
                console.error('Autocomplete error:', err);
            }
        }
        return;
    }

    if (processedInteractions.has(interaction.id)) return;
    processedInteractions.add(interaction.id);
    setTimeout(() => processedInteractions.delete(interaction.id), 10000);

    if (interaction.isChatInputCommand()) {
        const member = interaction.member;

        if (['vouch', 'toggle-stocks', 'set-orig-price'].includes(interaction.commandName)) {
            if (!member || !member.roles.cache.has(STAFF_ROLE_ID)) {
                return interaction.reply({ content: 'You do not have permission to use this command.', flags: MessageFlags.Ephemeral });
            }
        }

        switch (interaction.commandName) {
            case 'vouch':
                return await handleVouchCommand(interaction);
            case 'pay':
                return await handlePayCommand(interaction);
            case 'calcu':
                return await handleCalcuCommand(interaction);
            case 'roblox-calcu':
                return await handleRobloxCalcuCommand(interaction);
            case 'search-catalogue':
                return await handleSearchCatalogueCommand(interaction);
            case 'toggle-stocks':
                return await handleToggleStocksCommand(interaction);
            case 'set-orig-price':
                return await handleSetOrigPriceCommand(interaction);
            default:
                break;
        }
    } else if (interaction.isButton()) {
        if (interaction.customId === 'copy_acc_number') {
            return await interaction.reply({ 
                content: 'Your account number is: `0969 323 8079`', 
                flags: MessageFlags.Ephemeral 
            });
        }
    }
});

// ==========================================
// 5. COMMAND HANDLERS
// ==========================================

// --- /vouch Command Handler ---
async function handleVouchCommand(interaction) {
    const buyer = interaction.options.getUser('buyer');
    const vouchCode = generateUniqueVouchCode();

    const now = Date.now();
    const expiryTime = now + (12 * 60 * 60 * 1000);
    const countdownString = `<t:${Math.floor(expiryTime / 1000)}:R>`;

    activeVouches.set(vouchCode, {
        buyerId: buyer.id,
        channelId: interaction.channelId,
        expiresAt: expiryTime,
        fulfilled: false
    });

    const vouchEmbedDescription = 
`_ _
 vouch your ιtems wιthιn 12 hours:
 follow the vouch formɑt gιven <:022:1567870763246161940> 
_ _
<:locket:1560692689513746487> your vouch code is:
\` ${vouchCode} \`
-# ${buyer}, you hɑve ${countdownString} to vouch !
_ _`;

    const channelButton = new ButtonBuilder()
        .setLabel('go to vouch channel')
        .setStyle(ButtonStyle.Link)
        .setURL(VOUCH_CHANNEL_URL);

    const row = new ActionRowBuilder().addComponents(channelButton);

    const embed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(vouchEmbedDescription);

    const sentMessage = await interaction.channel.send({ 
        content: `${buyer}`, 
        embeds: [embed],
        components: [row]
    });

    await interaction.reply({ 
        content: `✅ Vouch timer sent for ${buyer} (Generated Code: \`${vouchCode}\`).`, 
        flags: MessageFlags.Ephemeral 
    });

    try {
        const dmMessage = 
`_ _
    your vouch code : \` ${vouchCode} \` 
    is vɑlid to be used incɑse  of  reports
    ɑnd issues. wrong  vouch  codes  will
    result to voided reports. thank u sm!
_ _
-# use  this  for  premiums  ɑnd  commies  only  !
-# disregard this message if  bought other items
_ _`;
        await buyer.send({ 
            embeds: [new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(dmMessage)],
            components: [row]
        });
    } catch (err) {
        console.error('Could not send DM to buyer:', err);
    }

    setTimeout(async () => {
        const currentVouchState = activeVouches.get(vouchCode);
        if (currentVouchState && !currentVouchState.fulfilled) {
            try {
                await sentMessage.react('<:proc:1556231449055862824>');
                await sentMessage.react('<a:spiral:1555857356082909315>');
            } catch (err) {
                console.error('Failed to add expiration reactions:', err);
            }

            const targetChannel = await client.channels.fetch(currentVouchState.channelId).catch(() => null);
            const penaltyMessage = 
`_ _
     ur wɑrrɑntιe's voιded <:022:1567870763246161940> 
     you cɑnnot  creɑte ɑ  tix
     for 24 hours;  temp  bɑn.
_ _`;

            const penaltyEmbed = new EmbedBuilder()
                .setColor(PASTEL_BLUE)
                .setDescription(penaltyMessage);

            if (targetChannel) {
                await targetChannel.send({ 
                    content: `<@${currentVouchState.buyerId}>`, 
                    embeds: [penaltyEmbed],
                    components: [row]
                });
            }

            try {
                const buyerUser = await client.users.fetch(currentVouchState.buyerId).catch(() => null);
                if (buyerUser) {
                    await buyerUser.send({ 
                        embeds: [penaltyEmbed],
                        components: [row]
                    });
                }
            } catch (dmErr) {
                console.error('Could not send warranty void DM to buyer:', dmErr);
            }

            try {
                const guild = interaction.guild;
                const targetMember = await guild.members.fetch(currentVouchState.buyerId).catch(() => null);
                if (targetMember) {
                    await targetMember.roles.add(NO_VOUCH_ROLE_ID);

                    setTimeout(async () => {
                        await targetMember.roles.remove(NO_VOUCH_ROLE_ID).catch(() => {});
                    }, 24 * 60 * 60 * 1000);
                }
            } catch (err) {
                console.error('Failed to assign warranty void role:', err);
            }

            activeVouches.delete(vouchCode);
        }
    }, 12 * 60 * 60 * 1000);
}

// --- /pay Command Handler ---
async function handlePayCommand(interaction) {
    const price = interaction.options.getNumber('price');
    const formattedPrice = price.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const imageUrl = 'https://cdn.discordapp.com/attachments/1560207522521022494/1568499475004260503/yra_gcash.png?ex=6af00a78&is=6aeeb8f8&hm=b469c05251d56e50c5ea02977884fc9a9258e42dce7aa43be3b67fd6c80df3c2';

    const embedDescription = 
`_ _
       <:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019>
          **ƒor gcɑsh pɑyment :**
-# _ _         qr code included. scan !

> -# _ _   <:025:1567870892082470992>   \` 0969 323 8079  \`
> -# _ _   <:025:1567870892082470992>   \` A.F. \` ɑcc initiɑls

> -# _ _   **totαl αmount to pαy:**   \` ₱     ${formattedPrice} \`

-# _ _   <:zz_blueheart3:1555584821529546752>   send **screenshot** of the receipt
-# _ _   <:zz_blueheart3:1555584821529546752>   extra ɑmount sent ɑre tippies !
_ _`;

    const copyButton = new ButtonBuilder()
        .setCustomId('copy_acc_number')
        .setLabel('copy acc number')
        .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(copyButton);

    const embed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(embedDescription)
        .setImage(imageUrl);

    await interaction.channel.send({
        embeds: [embed],
        components: [row]
    });

    return interaction.reply({ content: '✅ Payment embed sent successfully to the channel!', flags: MessageFlags.Ephemeral });
}

// --- /calcu Command Handler ---
async function handleCalcuCommand(interaction) {
    const exprInput = interaction.options.getString('expression');

    try {
        let processedExpr = exprInput.trim().toLowerCase();

        if (/^\d+(?:\.\d+)?\s*ct$/.test(processedExpr)) {
            const target = parseFloat(processedExpr);
            const listPrice = Math.ceil(target / 0.7);
            const embed = new EmbedBuilder()
                .setColor(PASTEL_BLUE)
                .setDescription(`\` input \` : ${exprInput}\n\` result (Covered Tax) \` : List at **${listPrice.toLocaleString()}** Robux to receive **${target.toLocaleString()}**`);
            return interaction.reply({ embeds: [embed] });
        }

        if (/^\d+(?:\.\d+)?\s*nct$/.test(processedExpr)) {
            const listAmount = parseFloat(processedExpr);
            const received = Math.floor(listAmount * 0.7);
            const embed = new EmbedBuilder()
                .setColor(PASTEL_BLUE)
                .setDescription(`\` input \` : ${exprInput}\n\` result (Not Covered Tax) \` : Listing at **${listAmount.toLocaleString()}** yields **${received.toLocaleString()}** Robux`);
            return interaction.reply({ embeds: [embed] });
        }

        processedExpr = processedExpr.replace(/sqrt\s*\(([^)]+)\)/g, 'Math.sqrt($1)');
        processedExpr = processedExpr.replace(/(\d+(?:\.\d+)?)\s*([km])/gi, (match, num, suffix) => {
            const multiplier = suffix.toLowerCase() === 'k' ? 1000 : 1000000;
            return parseFloat(num) * multiplier;
        });

        if (!/^[\d\+\-\*\/\.\(\)\sMath\.sqrt]+$/.test(processedExpr)) {
            return interaction.reply({ 
                content: '❌ Invalid expression! Use numbers, operators (+, -, *, /), k/m shorthand, sqrt(), or tax shorthand (ct/nct).', 
                flags: MessageFlags.Ephemeral 
            });
        }

        const result = Function('"use strict";return (' + processedExpr + ')')();

        if (isNaN(result) || !isFinite(result)) {
            return interaction.reply({ content: '❌ Invalid mathematical calculation result.', flags: MessageFlags.Ephemeral });
        }

        const embed = new EmbedBuilder()
            .setColor(PASTEL_BLUE)
            .setDescription(`\` input \` : ${exprInput}\n\` result \` : **${result.toLocaleString()}**`);

        return interaction.reply({ embeds: [embed] });
    } catch (err) {
        return interaction.reply({ content: '❌ Failed to calculate expression. Please check your format (e.g., `1.5k + 500`, `sqrt(144)`, `100ct`).', flags: MessageFlags.Ephemeral });
    }
}

// --- /roblox-calcu Command Handler ---
async function handleRobloxCalcuCommand(interaction) {
    const method = interaction.options.getString('method');
    const rate = interaction.options.getNumber('rate');
    const amount = interaction.options.getNumber('amount');

    const totalPrice = (amount / 100) * rate;
    const formattedPrice = totalPrice.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    let embedDescription = '';

    if (method === 'gamepass') {
        const ct = Math.ceil(amount / 0.7);
        const nct = Math.floor(amount * 0.7);

        embedDescription = 
            `_ _\n` +
            `**rbx amount:** \` ${amount.toLocaleString()} \`\n` +
            `**ct:** \` ${ct.toLocaleString()} \`\n` +
            `**nct:** \` ${nct.toLocaleString()} \`\n` +
            `**price:** \` ₱     ${formattedPrice} \`\n` +
            `_ _`;
    } else {
        embedDescription = 
            `_ _\n` +
            `**rbx amount:** \` ${amount.toLocaleString()} \`\n` +
            `**price:** \` ₱     ${formattedPrice} \`\n` +
            `_ _`;
    }

    const embed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(embedDescription);

    return interaction.reply({ embeds: [embed] });
}

// --- /search-catalogue Command Handler ---
async function handleSearchCatalogueCommand(interaction) {
    const itemQuery = interaction.options.getString('item', true).trim();

    await interaction.deferReply();

    const [entry, rsPrice] = await Promise.all([
        Promise.resolve(getCatalogueEntry(itemQuery)),
        fetchResellerPrice(interaction.client, itemQuery),
    ]);

    const output = formatCatalogueLayout({
        origPrice: entry.origPrice,
        rsPrice,
        itemName: entry.itemName || itemQuery,
        stock: entry.stock,
    });

    return interaction.editReply({ content: output });
}

// --- /toggle-stocks Command Handler ---
async function handleToggleStocksCommand(interaction) {
    const itemName = interaction.options.getString('item', true).trim();
    const newStock = interaction.options.getInteger('stock', true);

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const updated = upsertCatalogueEntry({
        itemName,
        stock: newStock,
    });

    const rsPrice = await fetchResellerPrice(interaction.client, updated.itemName);
    const output = formatCatalogueLayout({
        origPrice: updated.origPrice,
        rsPrice,
        itemName: updated.itemName,
        stock: updated.stock,
    });

    await interaction.channel.send({ content: output });
    return interaction.editReply({
        content: `✅ Updated **${updated.itemName}** stock to **${updated.stock}**.`,
    });
}

// --- /set-orig-price Command Handler ---
async function handleSetOrigPriceCommand(interaction) {
    const itemName = interaction.options.getString('item', true).trim();
    const price = interaction.options.getString('price', true).trim();

    const updated = upsertCatalogueEntry({
        itemName,
        origPrice: price,
    });

    return interaction.reply({
        content: `✅ Set original / Discord price for **${updated.itemName}** to **₽ ${updated.origPrice}**.`,
        flags: MessageFlags.Ephemeral,
    });
}

client.login(process.env.DISCORD_TOKEN);
