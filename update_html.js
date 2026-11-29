const fs = require('fs');
const path = require('path');

const dir = __dirname;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

files.forEach(file => {
    let content = fs.readFileSync(path.join(dir, file), 'utf8');
    let changed = false;

    // 1. Remove toast
    if (content.includes('<div class="toast" id="toast"></div>')) {
        content = content.replace(/<div class="toast" id="toast"><\/div>\s*/g, '');
        changed = true;
    }

    // 2. Remove cart drawer HTML
    const cartRegex = /<!-- CART DRAWER -->[\s\S]*?<div class="cart-drawer" id="cartDrawer">[\s\S]*?<\/div>\s*<\/div>/g;
    if (cartRegex.test(content)) {
        content = content.replace(cartRegex, '');
        changed = true;
    }

    // 3. Add global.js right before </body>
    if (!content.includes('<script src="global.js"></script>')) {
        content = content.replace(/<\/body>/, '  <script src="global.js"></script>\n</body>');
        changed = true;
    }

    if (changed) {
        fs.writeFileSync(path.join(dir, file), content, 'utf8');
        console.log(`Updated ${file}`);
    }
});
