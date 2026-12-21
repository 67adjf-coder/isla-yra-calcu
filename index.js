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
    MessageFlags,
    ActivityType,
} = require('discord.js');
const express = require('express');
require('dotenv').config();

// ==========================================
// 1. CONFIGURATION & WEB SERVER SETUP
// ==========================================
const app = express();
const PORT = process.env.PORT || 10000;

app.get('/', (_req, res) => res.status(200).send('Coastal Cart Bot is online.'));
app.listen(PORT, '0.0.0.0', () => console.log(`Web server listening on port ${PORT}`));

const STAFF_ROLE_ID = '1533372358755221566';
const NO_VOUCH_ROLE_ID = '1557329338943283240';
const VOUCH_CHANNEL_ID = '1507271897962778706';
const VOUCH_CHANNEL_URL = 'https://discord.com/channels/1507214174084927498/1507271897962778706';
const RESELLER_PRICELIST_CHANNEL_ID = '1534188385739083957';
const GCASH_QR_IMAGE_URL =
    'https://cdn.discordapp.com/attachments/1560207522521022494/1568499475004260503/yra_gcash.png?ex=6af00a78&is=6aeeb8f8&hm=b469c05251d56e50c5ea02977884fc9a9258e42dce7aa43be3b67fd6c80df3c2';
const PASTEL_BLUE = 0xAEC6CF;
const CHANNEL_CACHE_TTL_MS = 60_000;

const CONSTANT_PRICES = {
    nitro: '250',
    'discord nitro': '250',
};

const UNLIMITED_STOCK_KEYWORDS = [
    'bobaks',
    'robux',
    'rbx',
    'dias',
    'dia',
    'diamonds',
    'mlbb',
    'wdpass',
    'vp',
    'valorant points',
    'valo points',
    'wc',
    'wild rift',
    'wildrift',
    'garena shells',
    'cp',
    'cod points',
];

const ORIG_CHANNEL_MAP = {
    dias: '1522824747195437118',
    vp: '1507272647224856606',
    rp: '1507272647224856606',
    'cod points': '1507272647224856606',
    cp: '1507272647224856606',
    robux: '1507272415951192084',
    rbx: '1507272415951192084',
    cgpt: '1555580219182555157',
    'chat gpt': '1555580219182555157',
    chatgpt: '1555580219182555157',
    spotify: '1555580219182555157',
    spoti: '1555580219182555157',
    'alight motion': '1555580219182555157',
    canva: '1555580219182555157',
    netflix: '1555580219182555157',
    disney: '1555580219182555157',
    'amazon prime': '1555580219182555157',
    hbo: '1555580219182555157',
    crunchyroll: '1555580219182555157',
};

// Built-in pricelist from uploaded screenshots
const SCREENSHOT_PRICELIST = {
    dias: {
        '56': '56',
        '112': '110',
        '223': '216',
        '336': '327',
        '570': '545',
        '1163': '1085',
        '2398': '2170',
        '6042': '5400',
        'wdpass': '112',
    },
    double_dias: {
        '50+50': '57',
        '150+150': '162',
        '250+250': '266',
        '500+500': '540',
    },
    vp: {
        '475': '192',
        '1000': '380',
        '1475': '565',
        '2050': '760',
        '2525': '949',
        '3050': '1135',
        '3650': '1325',
        '4650': '1700',
        '5350': '1899',
        '5825': '2060',
        '6350': '2290',
        '7400': '2650',
        '8400': '3015',
        '9000': '3200',
        '10000': '3599',
        '10700': '3799',
        '11700': '4130',
        '16350': '5760',
        '22000': '7700',
        'battle pass': '380',
    },
    cp: {
        '208': '96',
        '416': '193',
        '648': '290',
        '1080': '480',
        '2320': '960',
        '3400': '1445',
        '4620': '1940',
        '5720': '2400',
        '6960': '2875',
        '8040': '3375',
        '9280': '3860',
        '10360': '4315',
        '11600': '4820',
        'reg bp': '160',
        'prem bp': '290',
    },
    wc: {
        '425': '191',
        '1000': '432',
        '1850': '785',
        '3275': '1370',
        '4800': '1965',
        '10000': '3930',
    },
    deko_giftlink: {
        '209': '85',
        '250': '105',
        '295': '120',
        '339': '140',
        '359': '155',
        '380': '165',
        '425': '190',
        '459': '220',
    },
    deko_login_nbee: {
        '209': '67',
        '250': '80',
        '295': '90',
        '339': '125',
        '359': '140',
        '380': '160',
        '425': '215',
        '459': '270',
    },
    bobaks: {
        'vplus 100': '50',
        'vplus 1000': '500',
        'via plus 100': '60',
        'via plus 1000': '600',
        'via gift 100': '43',
        'via gift 1000': '400',
    },
};

const STYLIZED_CHAR_MAP = {
    'α': 'a', 'ά': 'a', 'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'a',
    'β': 'b', 'ϐ': 'b',
    'γ': 'g',
    'δ': 'd',
    'ε': 'e', 'έ': 'e', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e',
    'ζ': 'z',
    'η': 'n', 'ή': 'n',
    'θ': 'th',
    'ι': 'i', 'ί': 'i', 'ΐ': 'i', 'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i',
    'κ': 'k',
    'λ': 'l',
    'μ': 'm',
    'ν': 'v',
    'ξ': 'x',
    'ο': 'o', 'ό': 'o', 'ò': 'o', 'ó': 'o', 'ô': 'o', 'ö': 'o',
    'π': 'pi',
    'ρ': 'p',
    'σ': 's', 'ς': 's', 'ϲ': 's',
    'τ': 't',
    'υ': 'u', 'ύ': 'u', 'ϋ': 'u', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u',
    'φ': 'ph',
    'χ': 'x',
    'ψ': 'ps',
    'ω': 'w', 'ώ': 'w',
    '’': "'", '‘': "'",
};

// ==========================================
// 2. STATE STORES & HELPERS
// ==========================================
const activeVouches = new Map();
const processedInteractions = new Set();
const catalogueStore = new Map(); // Map<key, { itemName, origPrice, stock, updatedAt }>
const channelCache = new Map();   // Map<channelId, { fetchedAt, blocks }>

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

function foldText(input) {
    let text = String(input || '').toLowerCase();
    for (const [glyph, plain] of Object.entries(STYLIZED_CHAR_MAP)) {
        text = text.split(glyph).join(plain);
    }
    return text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9'\s+]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeItemQuery(query) {
    return foldText(query)
        .replace(/\b(valo\s*points?|valorant\s*points?)\b/g, 'vp')
        .replace(/\b(dia|diamonds?)\b/g, 'dias')
        .replace(/\b(cod\s*points?|codm\s*cp|garena\s*shells?)\b/g, 'cp')
        .replace(/\b(wild\s*rift|wildrift)\b/g, 'wc')
        .replace(/\b(robux|rbx|r\$)\b/g, 'bobaks')
        .replace(/\b(decor|decors|deko|dekors|dekorations?|nameplate|nameplates|namepl4te)\b/g, 'deko')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeItemKey(name) {
    return normalizeItemQuery(name);
}

function looseMatchItem(text, query) {
    const foldedText = normalizeItemQuery(text);
    const foldedQuery = normalizeItemQuery(query);
    if (!foldedQuery) return false;

    const tokens = foldedQuery.split(/\s+/).filter(Boolean);
    const textNoAp = foldedText.replace(/'/g, '');
    return tokens.every(
        (tok) => foldedText.includes(tok) || textNoAp.includes(tok.replace(/'/g, ''))
    );
}

function hasStaffRole(interaction) {
    return Boolean(interaction.member?.roles?.cache?.has(STAFF_ROLE_ID));
}

function isUnlimitedStockItem(itemQuery) {
    const q = normalizeItemQuery(itemQuery);
    return UNLIMITED_STOCK_KEYWORDS.some((kw) => q.includes(normalizeItemQuery(kw)));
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
            origPrice !== undefined && origPrice !== null && String(origPrice).trim() !== ''
                ? String(origPrice).replace(/^[₱₽]\s*/, '').trim()
                : existing
                  ? existing.origPrice
                  : 'N/A',
        stock:
            stock !== undefined && stock !== null
                ? Math.max(0, Number(stock) || 0)
                : existing
                  ? existing.stock
                  : 0,
        updatedAt: new Date().toISOString(),
    };

    catalogueStore.set(key, nextEntry);
    return nextEntry;
}

// ==========================================
// 3. PRICELIST & CHANNEL LOOKUPS
// ==========================================
function lookupScreenshotPrice(itemQuery, origPriceHint = null) {
    const q = normalizeItemQuery(itemQuery);

    if (q === 'nitro' || q.includes('discord nitro') || /\bnitro\b/.test(q)) {
        return CONSTANT_PRICES.nitro;
    }

    const decorMatch = q.match(/\b(\d+)\s+deko\b/) || q.match(/\bdeko\s+(\d+)\b/);
    if (decorMatch) {
        const tier = decorMatch[1];
        if (q.includes('nbee') || q.includes('login')) {
            if (SCREENSHOT_PRICELIST.deko_login_nbee[tier]) {
                return SCREENSHOT_PRICELIST.deko_login_nbee[tier];
            }
        }
        if (SCREENSHOT_PRICELIST.deko_giftlink[tier]) {
            return SCREENSHOT_PRICELIST.deko_giftlink[tier];
        }
        return null;
    }

    if (q.includes('double') || q.includes('2x') || q.includes('+')) {
        const pairMatch = q.match(/\b(\d+)\s*\+\s*(\d+)\b/);
        if (pairMatch) {
            const pairKey = `${pairMatch[1]}+${pairMatch[2]}`;
            if (SCREENSHOT_PRICELIST.double_dias[pairKey]) {
                return SCREENSHOT_PRICELIST.double_dias[pairKey];
            }
        }

        const singleAmt = q.match(/\b(50|150|250|500)\b/)?.[1];
        if (singleAmt && SCREENSHOT_PRICELIST.double_dias[`${singleAmt}+${singleAmt}`]) {
            return SCREENSHOT_PRICELIST.double_dias[`${singleAmt}+${singleAmt}`];
        }
    }

    if (q.includes('dias') || q.includes('mlbb') || q.includes('wdpass') || q.includes('weekly pass')) {
        if (q.includes('wdpass') || q.includes('weekly')) return SCREENSHOT_PRICELIST.dias.wdpass;
        const amt = q.match(/\b(\d+)\b/)?.[1];
        if (amt && SCREENSHOT_PRICELIST.dias[amt]) return SCREENSHOT_PRICELIST.dias[amt];
    }

    if (q.includes('vp')) {
        if (q.includes('battle pass') || q.includes('bp')) return SCREENSHOT_PRICELIST.vp['battle pass'];
        const amt = q.match(/\b(\d+)\b/)?.[1];
        if (amt && SCREENSHOT_PRICELIST.vp[amt]) return SCREENSHOT_PRICELIST.vp[amt];
    }

    if (q.includes('cp')) {
        if (q.includes('prem bp')) return SCREENSHOT_PRICELIST.cp['prem bp'];
        if (q.includes('reg bp') || q.includes('bp')) return SCREENSHOT_PRICELIST.cp['reg bp'];
        const amt = q.match(/\b(\d+)\b/)?.[1];
        if (amt && SCREENSHOT_PRICELIST.cp[amt]) return SCREENSHOT_PRICELIST.cp[amt];
    }

    if (q.includes('wc')) {
        const amt = q.match(/\b(\d+)\b/)?.[1];
        if (amt && SCREENSHOT_PRICELIST.wc[amt]) return SCREENSHOT_PRICELIST.wc[amt];
    }

    if (q.includes('bobaks')) {
        const amt = q.match(/\b(\d+)\b/)?.[1] || '100';
        if (q.includes('gift')) return SCREENSHOT_PRICELIST.bobaks[`via gift ${amt}`] || null;
        if (q.includes('plus') && !q.includes('vplus')) {
            return SCREENSHOT_PRICELIST.bobaks[`via plus ${amt}`] || null;
        }
        return SCREENSHOT_PRICELIST.bobaks[`vplus ${amt}`] || null;
    }

    if (q.includes('nbee') || q.includes('login')) {
        const tier = (origPriceHint || q.match(/\b(\d+)\b/)?.[1] || '').replace(/[^\d]/g, '');
        if (tier && SCREENSHOT_PRICELIST.deko_login_nbee[tier]) {
            return SCREENSHOT_PRICELIST.deko_login_nbee[tier];
        }
    }

    if (q.includes('deko') || q.includes('giftlink')) {
        const tier = (origPriceHint || q.match(/\b(\d+)\b/)?.[1] || '').replace(/[^\d]/g, '');
        if (tier && SCREENSHOT_PRICELIST.deko_giftlink[tier]) {
            return SCREENSHOT_PRICELIST.deko_giftlink[tier];
        }
    }

    return null;
}

function getCategoryChannelForItem(itemQuery) {
    const q = normalizeItemQuery(itemQuery);
    for (const [keyword, channelId] of Object.entries(ORIG_CHANNEL_MAP)) {
        if (q.includes(normalizeItemQuery(keyword))) {
            return channelId;
        }
    }
    return null;
}

async function fetchChannelMessageBlocks(client, channelId) {
    const cached = channelCache.get(channelId);
    if (cached && Date.now() - cached.fetchedAt < CHANNEL_CACHE_TTL_MS) {
        return cached.blocks;
    }

    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return [];

    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    if (!messages) return [];

    const blocks = [...messages.values()]
        .sort((a, b) => b.createdTimestamp - a.createdTimestamp)
        .map((msg) => {
            const embedTexts = (msg.embeds || []).flatMap((e) => [
                e.title || '',
                e.description || '',
                ...(e.fields || []).map((f) => `${f.name} ${f.value}`),
            ]);
            return [msg.content || '', ...embedTexts].filter(Boolean).join('\n');
        });

    channelCache.set(channelId, { fetchedAt: Date.now(), blocks });
    return blocks;
}

function extractPriceFromLine(line, query) {
    let cleaned = normalizeItemQuery(line);
    for (const tok of normalizeItemQuery(query).split(/\s+/)) {
        if (tok && !/^\d+$/.test(tok)) {
            const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ');
        }
    }

    const labeledMatch = cleaned.match(
        /(?:p|php|orig|rs|price)\s*[:\-–]?\s*([0-9]+(?:\.[0-9]{1,2})?)/i
    );
    if (labeledMatch) return labeledMatch[1];

    const numMatch = cleaned.match(/\b([0-9]+(?:\.[0-9]{1,2})?)\b/);
    return numMatch ? numMatch[1] : null;
}

async function findPriceByItemName(client, channelId, itemQuery) {
    const blocks = await fetchChannelMessageBlocks(client, channelId);

    for (const block of blocks) {
        const lines = block.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
            if (looseMatchItem(lines[i], itemQuery)) {
                for (const candidate of [lines[i], lines[i + 1] || '']) {
                    const price = extractPriceFromLine(candidate, itemQuery);
                    if (price) return price;
                }
            }
        }
    }

    return null;
}

async function fetchResellerPrice(client, itemQuery, origPriceHint = null) {
    const screenshotPrice = lookupScreenshotPrice(itemQuery, origPriceHint);
    if (screenshotPrice) return screenshotPrice;

    const byName = await findPriceByItemName(client, RESELLER_PRICELIST_CHANNEL_ID, itemQuery);
    if (byName) return byName;

    return 'n/a';
}

// ==========================================
// 4. MESSAGE FORMATTERS
// ==========================================
function formatSearchShopLayout({ itemName, price, stock }) {
    const cleanPrice =
        price === undefined || price === null || String(price).trim() === ''
            ? 'n/a'
            : String(price).trim();
    const stockText = stock === undefined || stock === null ? 'n/a' : String(stock);

    return [
        '_ _',
        `      <:020:1556597875499081778>    \` ${itemName} \``,
        `      <:uno_coastal:1569645984424661085>    \` price :  ${cleanPrice} \``,
        `      <:proc:1556231449055862824>    \` stocks : ${stockText} \``,
        '_ _',
    ].join('\n');
}

function formatCatalogueLayout({ origPrice, rsPrice, itemName, stock }) {
    const cleanOrig = String(origPrice || 'N/A').replace(/^[₱₽]\s*/, '').trim();
    const cleanRs = String(rsPrice || 'N/A').replace(/^[₱₽]\s*/, '').trim();
    const stockText = stock > 0 ? `${stock}` : '0 (out of stock)';

    return `_ _
>       <:020:1556597875499081778>   ** shop catalogue **   

-# _ _      \` orig price :\`  <:glow_dots:1560696020852019310>   ** ₽ ${cleanOrig} **
-# _ _      \` rs   price :\`  <:glow_dots:1560696020852019310>   ** ₽ ${cleanRs} **
-# _ _      \` item  name :\`  <:glow_dots:1560696020852019310>  ** ${itemName}**
-# _ _               <:dd_03:1556525798972981298>  stocks available: **${stockText}**
_ _`;
}

// ==========================================
// 5. SLASH COMMAND DEFINITIONS
// ==========================================
const commands = [
    new SlashCommandBuilder()
        .setName('search-shop')
        .setDescription('Search an item in the shop for its price and current stocks')
        .addStringOption((opt) =>
            opt
                .setName('item')
                .setDescription('Item name (e.g., nitro, 459 decor, 1475 vp, 56 dias, 50 + 50)')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    new SlashCommandBuilder()
        .setName('toggle-stocks')
        .setDescription('Update available stock count for an item and display the shop catalogue')
        .addStringOption((opt) =>
            opt.setName('item').setDescription('Item name').setRequired(true).setAutocomplete(true)
        )
        .addIntegerOption((opt) =>
            opt
                .setName('stock')
                .setDescription('Number of stocks available (0 if out of stock)')
                .setRequired(true)
                .setMinValue(0)
        ),

    new SlashCommandBuilder()
        .setName('set-orig-price')
        .setDescription('Set or update the Discord / in-app / in-game original price for an item')
        .addStringOption((opt) =>
            opt.setName('item').setDescription('Item name').setRequired(true).setAutocomplete(true)
        )
        .addStringOption((opt) =>
            opt.setName('price').setDescription('Original / Discord price (e.g., 459)').setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('vouch')
        .setDescription('Create a vouch timer and requirement for a buyer')
        .addUserOption((opt) => opt.setName('buyer').setDescription('Select the buyer').setRequired(true)),

    new SlashCommandBuilder()
        .setName('pay')
        .setDescription('Send a payment requirement embed with GCash details and QR code')
        .addNumberOption((opt) =>
            opt.setName('price').setDescription('The total amount to pay').setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('calcu')
        .setDescription('Calculate numbers with k, m, sqrt, and Roblox tax (ct/nct)')
        .addStringOption((opt) =>
            opt
                .setName('expression')
                .setDescription('e.g., 1.5k + 500, sqrt(16), 100ct, or 100nct')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('roblox-calcu')
        .setDescription('Calculate Roblox purchase totals by method, rate per 100 rbx, and amount')
        .addStringOption((opt) =>
            opt
                .setName('method')
                .setDescription('Select the purchase method')
                .setRequired(true)
                .addChoices(
                    { name: 'Via Plus', value: 'via plus' },
                    { name: 'Gamepass', value: 'gamepass' },
                    { name: 'Payout', value: 'payout' },
                    { name: 'Gifting', value: 'gifting' }
                )
        )
        .addNumberOption((opt) =>
            opt.setName('rate').setDescription('Rate in PHP per 100 Robux (e.g., 60)').setRequired(true)
        )
        .addNumberOption((opt) =>
            opt.setName('amount').setDescription('Total Robux needed (e.g., 2000)').setRequired(true)
        ),
].map((cmd) => cmd.toJSON());

// ==========================================
// 6. DISCORD CLIENT & EVENT LISTENERS
// ==========================================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ],
});

client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    client.user.setActivity('vouch within 12 hours !', { type: ActivityType.Watching });

    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    try {
        await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
        console.log('Slash commands registered successfully!');
    } catch (error) {
        console.error('Error registering commands:', error);
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || message.channel.id !== VOUCH_CHANNEL_ID) return;

    const content = message.content;
    let matchedVouchCode = null;
    for (const [vouchCode, vouchData] of activeVouches.entries()) {
        if (!vouchData.fulfilled && content.includes(vouchCode)) {
            matchedVouchCode = vouchCode;
            break;
        }
    }

    if (matchedVouchCode) {
        const vouchData = activeVouches.get(matchedVouchCode);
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
        return;
    }

    for (const [vouchCode, vouchData] of activeVouches.entries()) {
        if (!vouchData.fulfilled && message.author.id === vouchData.buyerId) {
            try {
                await message.react('<:proc:1556231449055862824>');
                await message.react('<a:spiral:1555857356082909315>');
            } catch (_err) {}

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('go to vouch channel')
                    .setStyle(ButtonStyle.Link)
                    .setURL(VOUCH_CHANNEL_URL)
            );
            const penaltyEmbed = new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(
                `_ _\n     ur wɑrrɑntιe's voιded <:022:1567870763246161940>\n     you cɑnnot  creɑte ɑ  tix\n     for 24 hours;  temp  bɑn.\n_ _`
            );

            await message.channel.send({
                content: `<@${vouchData.buyerId}>`,
                embeds: [penaltyEmbed],
                components: [row],
            });
            await message.author.send({ embeds: [penaltyEmbed], components: [row] }).catch(() => {});

            const member = await message.guild?.members.fetch(vouchData.buyerId).catch(() => null);
            if (member) {
                await member.roles.add(NO_VOUCH_ROLE_ID).catch(() => {});
                setTimeout(() => member.roles.remove(NO_VOUCH_ROLE_ID).catch(() => {}), 24 * 60 * 60 * 1000);
            }

            activeVouches.delete(vouchCode);
            break;
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (interaction.isAutocomplete()) {
        const focused = interaction.options.getFocused() || '';
        const matches = [...catalogueStore.values()]
            .filter((entry) => looseMatchItem(entry.itemName, focused))
            .slice(0, 25);

        return interaction
            .respond(
                matches.map((entry) => ({
                    name: `${entry.itemName} (${entry.stock} stock • orig ₽${entry.origPrice})`.slice(0, 100),
                    value: entry.itemName.slice(0, 100),
                }))
            )
            .catch(() => {});
    }

    if (processedInteractions.has(interaction.id)) return;
    processedInteractions.add(interaction.id);
    setTimeout(() => processedInteractions.delete(interaction.id), 10_000);

    if (interaction.isButton()) {
        if (interaction.customId === 'copy_acc_number') {
            return interaction.reply({
                content: 'Your account number is: `0969 323 8079`',
                flags: MessageFlags.Ephemeral,
            });
        }

        if (interaction.customId.startsWith('copy_vouch_code:')) {
            const code = interaction.customId.split(':')[1];
            return interaction.reply({
                content: `Your vouch code is: \`${code}\``,
                flags: MessageFlags.Ephemeral,
            });
        }
        return;
    }

    if (!interaction.isChatInputCommand()) return;

    const staffOnlyCommands = ['vouch', 'toggle-stocks', 'set-orig-price'];
    if (staffOnlyCommands.includes(interaction.commandName) && !hasStaffRole(interaction)) {
        return interaction.reply({
            content: 'You do not have permission to use this command.',
            flags: MessageFlags.Ephemeral,
        });
    }

    switch (interaction.commandName) {
        case 'search-shop':
            return handleSearchShopCommand(interaction);
        case 'toggle-stocks':
            return handleToggleStocksCommand(interaction);
        case 'set-orig-price':
            return handleSetOrigPriceCommand(interaction);
        case 'vouch':
            return handleVouchCommand(interaction);
        case 'pay':
            return handlePayCommand(interaction);
        case 'calcu':
            return handleCalcuCommand(interaction);
        case 'roblox-calcu':
            return handleRobloxCalcuCommand(interaction);
        default:
            break;
    }
});

// ==========================================
// 7. COMMAND HANDLERS
// ==========================================
async function handleSearchShopCommand(interaction) {
    const itemQuery = interaction.options.getString('item', true).trim();
    await interaction.deferReply();

    const entry = getCatalogueEntry(itemQuery);
    const categoryChannelId = getCategoryChannelForItem(itemQuery);
    let price = lookupScreenshotPrice(itemQuery, entry.origPrice);

    const normalized = normalizeItemQuery(itemQuery);
    const isDecorQuery = /\b\d+\s+deko\b|\bdeko\s+\d+\b/.test(normalized);

    if (!price && !isDecorQuery && categoryChannelId) {
        const [foundRs, foundOrig] = await Promise.all([
            findPriceByItemName(interaction.client, RESELLER_PRICELIST_CHANNEL_ID, itemQuery),
            findPriceByItemName(interaction.client, categoryChannelId, itemQuery),
        ]);
        price = foundRs || foundOrig || entry.origPrice || 'n/a';
    }

    if (!price && !isDecorQuery) {
        const rsPrice = await fetchResellerPrice(interaction.client, itemQuery, entry.origPrice);
        price = rsPrice || entry.origPrice || 'n/a';
    }

    if (!price) {
        price = 'n/a';
    }

    const stockValue = isUnlimitedStockItem(itemQuery)
        ? 'unlimited'
        : entry.updatedAt === null && entry.stock === 0
          ? 'n/a'
          : entry.stock;

    return interaction.editReply({
        content: formatSearchShopLayout({
            itemName: entry.itemName || itemQuery,
            price,
            stock: stockValue,
        }),
    });
}

async function handleToggleStocksCommand(interaction) {
    const itemName = interaction.options.getString('item', true).trim();
    const newStock = interaction.options.getInteger('stock', true);
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const updated = upsertCatalogueEntry({ itemName, stock: newStock });
    const rsPrice = await fetchResellerPrice(interaction.client, updated.itemName, updated.origPrice);
    const output = formatCatalogueLayout({
        origPrice: updated.origPrice,
        rsPrice,
        itemName: updated.itemName,
        stock: updated.stock,
    });

    if (interaction.channel?.isTextBased()) {
        await interaction.channel.send({ content: output });
    }

    return interaction.editReply({
        content: `✅ Updated **${updated.itemName}** stock to **${updated.stock}**.`,
    });
}

async function handleSetOrigPriceCommand(interaction) {
    const itemName = interaction.options.getString('item', true).trim();
    const price = interaction.options.getString('price', true).trim();
    const updated = upsertCatalogueEntry({ itemName, origPrice: price });

    return interaction.reply({
        content: `✅ Set original / Discord price for **${updated.itemName}** to **₽ ${updated.origPrice}**.`,
        flags: MessageFlags.Ephemeral,
    });
}

async function handleVouchCommand(interaction) {
    const buyer = interaction.options.getUser('buyer');
    const vouchCode = generateUniqueVouchCode();
    const expiryTime = Date.now() + 12 * 60 * 60 * 1000;
    const countdownString = `<t:${Math.floor(expiryTime / 1000)}:R>`;

    activeVouches.set(vouchCode, {
        buyerId: buyer.id,
        channelId: interaction.channelId,
        expiresAt: expiryTime,
        fulfilled: false,
    });

    const vouchEmbedDescription = [
        '_ _',
        `             your **vouch** code is : \` ${vouchCode} \``,
        '-# this code must be used in all items purchased in the shop',
        '-# need to report an item?  use the vouch code for  validity !!',
        '           incorrect / late / no vouch = void <:015:1567871388688064522>',
        '_ _',
        '**vouch format**',
        'i lav coastal cart for **item name**, **quantity** and **vouch code**',
        '+ message',
        '_ _',
        `> you have ${countdownString} remaining to vouch`,
    ].join('\n');

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setLabel('go to vouch channel')
            .setStyle(ButtonStyle.Link)
            .setURL(VOUCH_CHANNEL_URL),
        new ButtonBuilder()
            .setCustomId(`copy_vouch_code:${vouchCode}`)
            .setLabel('copy code')
            .setStyle(ButtonStyle.Secondary)
    );

    const embed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(vouchEmbedDescription);

    const sentMessage = await interaction.channel.send({
        content: `${buyer}`,
        embeds: [embed],
        components: [row],
    });
    await interaction.reply({
        content: `✅ Vouch timer sent for ${buyer} (Generated Code: \`${vouchCode}\`).`,
        flags: MessageFlags.Ephemeral,
    });

    const dmEmbed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(vouchEmbedDescription);
    await buyer.send({ embeds: [dmEmbed], components: [row] }).catch((err) => console.error('DM error:', err));

    setTimeout(async () => {
        const current = activeVouches.get(vouchCode);
        if (!current || current.fulfilled) return;

        await sentMessage.react('<:proc:1556231449055862824>').catch(() => {});
        await sentMessage.react('<a:spiral:1555857356082909315>').catch(() => {});

        const penaltyRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('go to vouch channel')
                .setStyle(ButtonStyle.Link)
                .setURL(VOUCH_CHANNEL_URL)
        );
        const penaltyEmbed = new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(
            `_ _\n     ur wɑrrɑntιe's voιded <:022:1567870763246161940>\n     you cɑnnot  creɑte ɑ  tix\n     for 24 hours;  temp  bɑn.\n_ _`
        );
        const targetChannel = await client.channels.fetch(current.channelId).catch(() => null);
        if (targetChannel) {
            await targetChannel.send({ content: `<@${current.buyerId}>`, embeds: [penaltyEmbed], components: [penaltyRow] });
        }

        const buyerUser = await client.users.fetch(current.buyerId).catch(() => null);
        if (buyerUser) {
            await buyerUser.send({ embeds: [penaltyEmbed], components: [penaltyRow] }).catch(() => {});
        }

        const member = await interaction.guild?.members.fetch(current.buyerId).catch(() => null);
        if (member) {
            await member.roles.add(NO_VOUCH_ROLE_ID).catch(() => {});
            setTimeout(() => member.roles.remove(NO_VOUCH_ROLE_ID).catch(() => {}), 24 * 60 * 60 * 1000);
        }

        activeVouches.delete(vouchCode);
    }, 12 * 60 * 60 * 1000);
}

async function handlePayCommand(interaction) {
    const price = interaction.options.getNumber('price');
    const formattedPrice = price.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('copy_acc_number')
            .setLabel('copy acc number')
            .setStyle(ButtonStyle.Secondary)
    );
    const embed = new EmbedBuilder()
        .setColor(PASTEL_BLUE)
        .setDescription(
            `_ _\n       <:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019><:yellowdns:1568478334906667019>\n          **ƒor gcɑsh pɑyment :**\n-# _ _         qr code included. scan !\n\n> -# _ _   <:025:1567870892082470992>   \` 0969 323 8079  \`\n> -# _ _   <:025:1567870892082470992>   \` A.F. \` ɑcc initiɑls\n\n> -# _ _   **totαl αmount to pαy:**   \` ₱     ${formattedPrice} \`\n\n-# _ _   <:zz_blueheart3:1555584821529546752>   send **screenshot** of the receipt\n-# _ _   <:zz_blueheart3:1555584821529546752>   extra ɑmount sent ɑre tippies !\n_ _`
        )
        .setImage(GCASH_QR_IMAGE_URL);

    await interaction.channel.send({ embeds: [embed], components: [row] });
    return interaction.reply({
        content: '✅ Payment embed sent successfully to the channel!',
        flags: MessageFlags.Ephemeral,
    });
}

async function handleCalcuCommand(interaction) {
    const exprInput = interaction.options.getString('expression');
    let processedExpr = exprInput.trim().toLowerCase();

    if (/^\d+(?:\.\d+)?\s*ct$/.test(processedExpr)) {
        const target = parseFloat(processedExpr);
        const listPrice = Math.ceil(target / 0.7);
        return interaction.reply({
            embeds: [
                new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(
                    `\` input \` : ${exprInput}\n\` result (Covered Tax) \` : List at **${listPrice.toLocaleString()}** Robux to receive **${target.toLocaleString()}**`
                ),
            ],
        });
    }

    if (/^\d+(?:\.\d+)?\s*nct$/.test(processedExpr)) {
        const listAmount = parseFloat(processedExpr);
        const received = Math.floor(listAmount * 0.7);
        return interaction.reply({
            embeds: [
                new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(
                    `\` input \` : ${exprInput}\n\` result (Not Covered Tax) \` : Listing at **${listAmount.toLocaleString()}** yields **${received.toLocaleString()}** Robux`
                ),
            ],
        });
    }

    processedExpr = processedExpr
        .replace(/sqrt\s*\(([^)]+)\)/g, 'Math.sqrt($1)')
        .replace(/(\d+(?:\.\d+)?)\s*([km])/gi, (_m, num, suffix) =>
            parseFloat(num) * (suffix.toLowerCase() === 'k' ? 1000 : 1_000_000)
        );

    if (!/^[\d\+\-\*\/\.\(\)\sMath\.sqrt]+$/.test(processedExpr)) {
        return interaction.reply({
            content: '❌ Invalid expression! Use numbers, +, -, *, /, k/m, sqrt(), or ct/nct.',
            flags: MessageFlags.Ephemeral,
        });
    }

    const result = Function(`"use strict";return (${processedExpr})`)();
    if (Number.isNaN(result) || !Number.isFinite(result)) {
        return interaction.reply({
            content: '❌ Invalid mathematical calculation result.',
            flags: MessageFlags.Ephemeral,
        });
    }

    return interaction.reply({
        embeds: [
            new EmbedBuilder()
                .setColor(PASTEL_BLUE)
                .setDescription(`\` input \` : ${exprInput}\n\` result \` : **${result.toLocaleString()}**`),
        ],
    });
}

async function handleRobloxCalcuCommand(interaction) {
    const method = interaction.options.getString('method');
    const rate = interaction.options.getNumber('rate');
    const amount = interaction.options.getNumber('amount');
    const totalPrice = (amount / 100) * rate;
    const formattedPrice = totalPrice.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    const lines = [`_ _`, `**rbx amount:** \` ${amount.toLocaleString()} \``];
    if (method === 'gamepass') {
        lines.push(`**ct:** \` ${Math.ceil(amount / 0.7).toLocaleString()} \``);
        lines.push(`**nct:** \` ${Math.floor(amount * 0.7).toLocaleString()} \``);
    }
    lines.push(`**price:** \` ₱     ${formattedPrice} \``, `_ _`);

    return interaction.reply({
        embeds: [new EmbedBuilder().setColor(PASTEL_BLUE).setDescription(lines.join('\n'))],
    });
}

client.login(process.env.DISCORD_TOKEN);
