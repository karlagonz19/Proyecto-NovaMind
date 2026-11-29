const fs = require('fs');
const path = require('path');

const dir = __dirname;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

files.forEach(file => {
    let content = fs.readFileSync(path.join(dir, file), 'utf8');
    let changed = false;

    // Check if there is an SVG inside nav-logo-icon
    const iconContainerRegex = /<div class="nav-logo-icon">([\s\S]*?)<\/div>/;
    
    const match = content.match(iconContainerRegex);
    if (match) {
        const innerContent = match[1];
        if (innerContent.includes('<svg')) {
            content = content.replace(iconContainerRegex, `<div class="nav-logo-icon">\n        <img src="NovaMind logo.png" alt="NovaMind" style="width: 100%; height: 100%; object-fit: contain;">\n      </div>`);
            changed = true;
        }
    }

    if (changed) {
        fs.writeFileSync(path.join(dir, file), content, 'utf8');
        console.log(`Updated logo in ${file}`);
    }
});
