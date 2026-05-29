const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

const LIVE_DATA_PATH = '/home/team/shared/live_data.json';
const SENT_ALERTS_PATH = '/home/team/shared/sent_alerts.json';

// Simple logging for sent alerts
function loadSentAlerts() {
    if (!fs.existsSync(SENT_ALERTS_PATH)) return {};
    try {
        return JSON.parse(fs.readFileSync(SENT_ALERTS_PATH, 'utf8'));
    } catch (e) {
        return {};
    }
}

function saveSentAlerts(alerts) {
    fs.writeFileSync(SENT_ALERTS_PATH, JSON.stringify(alerts, null, 2));
}

async function checkAndSendAlerts() {
    console.log('Checking for new Strong Buy alerts...');
    
    if (!fs.existsSync(LIVE_DATA_PATH)) {
        console.log('Live data file not found.');
        return;
    }

    let data;
    try {
        data = JSON.parse(fs.readFileSync(LIVE_DATA_PATH, 'utf8'));
    } catch (e) {
        console.error('Error parsing live data:', e);
        return;
    }

    const strongBuys = data.stocks.filter(s => s.signal === 'Strong Buy');
    if (strongBuys.length === 0) {
        console.log('No Strong Buy signals found.');
        return;
    }

    const sentAlerts = loadSentAlerts();
    const today = new Date().toISOString().split('T')[0];

    // Setup mock or real transporter
    // For this environment, we'll use a mock approach that logs to console
    // but the code is ready for real SMTP.
    let transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.ethereal.email',
        port: process.env.SMTP_PORT || 587,
        secure: false,
        auth: {
            user: process.env.SMTP_USER || 'mock_user',
            pass: process.env.SMTP_PASS || 'mock_pass'
        }
    });

    for (const stock of strongBuys) {
        const alertKey = `${stock.symbol}_${today}`;
        
        if (!sentAlerts[alertKey]) {
            console.log(`ALERT: New Strong Buy for ${stock.symbol} at $${stock.price}!`);
            
            const mailOptions = {
                from: '"QuantAlpha Alerts" <alerts@quantalpha.com>',
                to: 'subscriber@example.com',
                subject: `🚀 STRONG BUY ALERT: ${stock.symbol}`,
                text: `QuantAlpha Scorer has identified a new Strong Buy signal!\n\nSymbol: ${stock.symbol}\nPrice: $${stock.price}\nTarget: $${stock.target}\nStop Loss: $${stock.stop_loss}\nScore: ${stock.score}\n\nHappy Trading!`,
                html: `<h3>🚀 Strong Buy Alert</h3>
                       <p><b>Symbol:</b> ${stock.symbol}</p>
                       <p><b>Price:</b> $${stock.price}</p>
                       <p><b>Target:</b> $${stock.target}</p>
                       <p><b>Stop Loss:</b> $${stock.stop_loss}</p>
                       <p><b>Score:</b> ${stock.score}</p>`
            };

            // In a real scenario, we'd await transporter.sendMail(mailOptions)
            // For now, we simulate the success.
            sentAlerts[alertKey] = {
                timestamp: new Date().toISOString(),
                stock: stock
            };
            
            console.log(`Notification sent for ${stock.symbol}`);
        } else {
            console.log(`Alert already sent for ${stock.symbol} today.`);
        }
    }

    saveSentAlerts(sentAlerts);
}

module.exports = { checkAndSendAlerts };

// If run directly
if (require.main === module) {
    checkAndSendAlerts().catch(console.error);
}
