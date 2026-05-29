const fs = require('fs');
const path = require('path');

const envData = {
  production: false,
  firebase: {
    apiKey: process.env.FIREBASE_API_KEY || '',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.FIREBASE_APP_ID || ''
  }
};

const prodData = { ...envData, production: true };

const content = (data) => `export const environment = ${JSON.stringify(data, null, 2)};\n`;

const envDir = path.join(__dirname, '..', 'src', 'environments');

const envPath = path.join(envDir, 'environment.ts');
const prodPath = path.join(envDir, 'environment.prod.ts');

fs.writeFileSync(envPath, content(envData), 'utf8');
console.log(`Generated ${envPath}`);

fs.writeFileSync(prodPath, content(prodData), 'utf8');
console.log(`Generated ${prodPath}`);