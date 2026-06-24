const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { exec } = require('child_process');
const express = require('express');
const os = require('os');

// ==========================================
// CONFIG: GANTI DENGAN NOMOR WA ANDA
// ==========================================
const OWNER_NUMBER = '628123456789@c.us'; // Wajib berakhiran @c.us

// 1. MEMBUAT SERVER WEB AGAR RENDER TIDAK TIMEOUT
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('Bot WhatsApp Owner Aktif 24 Jam di Render!');
});

app.listen(PORT, () => {
    console.log(`Server web berjalan di port ${PORT}`);
});

// 2. INISIALISASI BOT WHATSAPP
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        // Argumen wajib agar Chrome bisa berjalan lancar di Linux Render
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ],
    }
});

// Menampilkan QR Code di log Render (Bisa di-scan via dashboard Render)
client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
    console.log('--- SCAN QR CODE DI BAWAH INI PADA LOG RENDER ---');
});

client.on('ready', () => {
    console.log('🚀 Bot WhatsApp (Fokus Owner) TELAH AKTIF DI RENDER!');
});

// 3. LOGIKA COMMAND BOT
client.on('message', async (msg) => {
    const isOwner = msg.from === OWNER_NUMBER;
    const messageBody = msg.body;
    const command = messageBody.toLowerCase();

    // --- MENU UMUM ---
    if (command === '.ping') {
        return msg.reply('Pong! Bot aktif di Render.');
    }

    if (command === '.menu') {
        let menuText = `*🤖 MENU BOT WHATSAPP RENDER*\n\n`;
        menuText += `*Perintah Publik:*\n`;
        menuText += `• \`.ping\` : Cek status bot\n`;
        menuText += `• \`.sticker\` : Ubah gambar jadi stiker\n\n`;
        
        if (isOwner) {
            menuText += `*👑 Perintah Khusus Owner:*\n`;
            menuText += `• \`.eval [kode]\` : Eksekusi JavaScript\n`;
            menuText += `• \`.term [perintah]\` : Akses Terminal Linux\n`;
            menuText += `• \`.bc [pesan]\` : Broadcast ke semua chat\n`;
            menuText += `• \`.block [nomor]\` : Blokir nomor otomatis\n`;
            menuText += `• \`.status\` : Cek RAM & Uptime Render\n`;
        }
        return msg.reply(menuText);
    }

    // --- FITUR STIKER (PUBLIK & OWNER) ---
    if (command === '.sticker' || command === '.stiker') {
        if (msg.hasMedia) {
            const media = await msg.downloadMedia();
            return client.sendMessage(msg.from, media, { sendMediaAsSticker: true, stickerName: "Bot Render", stickerAuthor: "Owner" });
        } else {
            return msg.reply('❌ Balas/kirim gambar dengan caption *.sticker*');
        }
    }

    // --- VALIDASI AKSES OWNER ---
    const ownerCommands = ['.eval', '.term', '.bc', '.block', '.status'];
    const currentCmd = command.split(' ')[0];
    if (ownerCommands.includes(currentCmd) && !isOwner) {
        return msg.reply('❌ Akses ditolak. Anda bukan owner bot.');
    }

    // --- FITUR CANGGIH OWNER ---
    
    // Eval JavaScript
    if (command.startsWith('.eval ')) {
        const code = messageBody.slice(6);
        try {
            let result = eval(code);
            if (typeof result !== 'string') result = require('util').inspect(result);
            return msg.reply(`*Hasil Eval:* \n\`\`\`${result}\`\`\``);
        } catch (err) {
            return msg.reply(`*Error:* \n\`\`\`${err}\`\`\``);
        }
    }

    // Terminal Linux Render
    if (command.startsWith('.term ')) {
        const termCommand = messageBody.slice(6);
        exec(termCommand, (error, stdout, stderr) => {
            if (error) return msg.reply(`*Exec Error:* \n\`\`\`${error.message}\`\`\``);
            if (stderr) return msg.reply(`*Stderr:* \n\`\`\`${stderr}\`\`\``);
            return msg.reply(`*Console Output:* \n\`\`\`${stdout || 'Selesai tanpa output.'}\`\`\``);
        });
    }

    // Broadcast Semua Chat
    if (command.startsWith('.bc ')) {
        const broadcastText = messageBody.slice(4);
        const chats = await client.getChats();
        let successCount = 0;
        await msg.reply('⏳ Mengirim broadcast...');
        for (let chat of chats) {
            try {
                await client.sendMessage(chat.id._serialized, broadcastText);
                successCount++;
            } catch (e) {}
        }
        return msg.reply(`📢 Terkirim ke ${successCount} chat.`);
    }

    // Blokir Nomor via Chat
    if (command.startsWith('.block ')) {
        const target = messageBody.slice(7).replace(/[^0-9]/g, '') + '@c.us';
        try {
            const contact = await client.getContactById(target);
            await contact.block();
            return msg.reply(`✅ Berhasil memblokir nomor: ${target.split('@')[0]}`);
        } catch (err) {
            return msg.reply(`❌ Gagal memblokir. Contoh: \`.block 6281234567\``);
        }
    }

    // Cek Spek Hosting Render
    if (command === '.status') {
        const totalRAM = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
        const freeRAM = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
        return msg.reply(`*💻 STATUS SERVER RENDER*\n\n• *Sisa RAM:* ${freeRAM} GB / ${totalRAM} GB\n• *Platform:* ${os.platform()} Linux`);
    }
});

client.initialize();
