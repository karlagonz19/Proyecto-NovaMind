/* ========================================================
   global.js - Manejo global del carrito y la sesión de usuario
   ======================================================== */

// Mapa de colores para las imágenes del carrito
const bgMap = { p1:'#d4eaf8', p2:'#dde8f8', p3:'#c8d8f4', p4:'#b8d8f0', p5:'#e0f0f8', p6:'#cce0f5' };

// Estado del carrito
let cart = JSON.parse(localStorage.getItem('novamind_cart')) || {};
let toastTimer;

// Crear e inyectar el HTML del Carrito y el Toast en el body
function injectGlobalUI() {
    // 0. Inyectar Estilos Globales (Carrito y Toast)
    if (!document.getElementById('globalCartStyles')) {
        const style = document.createElement('style');
        style.id = 'globalCartStyles';
        style.textContent = `
            /* CART DRAWER */
            .cart-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 300; opacity: 0; pointer-events: none; transition: opacity 0.25s; }
            .cart-overlay.open { opacity: 1; pointer-events: all; }
            .cart-drawer { position: fixed; top: 0; right: -380px; width: 360px; height: 100vh; background: white; z-index: 301; display: flex; flex-direction: column; box-shadow: -8px 0 32px rgba(0,0,0,0.15); transition: right 0.3s cubic-bezier(0.4,0,0.2,1); }
            .cart-drawer.open { right: 0; }
            .cart-header { background: #1a2e6e; color: white; padding: 1.2rem 1.4rem; display: flex; align-items: center; justify-content: space-between; }
            .cart-header h3 { font-size: 15px; font-weight: 600; margin: 0; }
            .cart-close { background: none; border: none; color: rgba(255,255,255,0.7); font-size: 22px; cursor: pointer; }
            .cart-close:hover { color: white; }
            .cart-items { flex: 1; overflow-y: auto; padding: 1rem; }
            .cart-empty { text-align: center; padding: 3rem 1rem; color: #5a7aaa; font-size: 13px; }
            .cart-empty-icon { font-size: 42px; margin-bottom: 10px; }
            .cart-item { display: flex; gap: 12px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid rgba(26,46,110,0.08); }
            .cart-item-img { width: 50px; height: 50px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }
            .cart-item-info { flex: 1; }
            .cart-item-name { font-size: 12px; font-weight: 600; color: #1a2e6e; margin-bottom: 2px; }
            .cart-item-price { font-size: 13px; font-weight: 600; color: #2a4ab5; }
            .cart-item-qty { display: flex; align-items: center; gap: 6px; margin-top: 5px; }
            .qty-btn { width: 22px; height: 22px; border-radius: 5px; border: 1px solid rgba(26,46,110,0.2); background: white; color: #1a2e6e; font-size: 15px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
            .qty-btn:hover { background: #d4eaf8; }
            .qty-num { font-size: 12px; font-weight: 600; color: #1a2e6e; min-width: 16px; text-align: center; }
            .cart-item-remove { background: none; border: none; color: #5a7aaa; font-size: 16px; cursor: pointer; transition: color 0.15s; }
            .cart-item-remove:hover { color: #e05252; }
            .cart-footer { padding: 1rem 1.4rem; border-top: 1px solid rgba(26,46,110,0.1); }
            .cart-total { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
            .cart-total-label { font-size: 13px; color: #5a7aaa; }
            .cart-total-price { font-size: 20px; font-weight: 700; color: #1a2e6e; }
            .btn-checkout { width: 100%; background: #2a4ab5; color: white; border: none; padding: 13px; border-radius: 9px; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.2s; }
            .btn-checkout:hover { background: #1a2e6e; }
            /* TOAST */
            .toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%) translateY(80px); background: #1a2e6e; color: white; padding: 10px 22px; border-radius: 30px; font-size: 13px; font-weight: 500; z-index: 500; transition: transform 0.3s; white-space: nowrap; box-shadow: 0 4px 16px rgba(0,0,0,0.2); pointer-events: none; }
            .toast.show { transform: translateX(-50%) translateY(0); }
        `;
        document.head.appendChild(style);
    }

    // 1. Inyectar Toast (notificaciones)
    if (!document.getElementById('toast')) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.id = 'toast';
        document.body.appendChild(toast);
    }

    // 2. Inyectar Cart Drawer (si no existe)
    if (!document.getElementById('cartDrawer')) {
        const cartOverlay = document.createElement('div');
        cartOverlay.className = 'cart-overlay';
        cartOverlay.id = 'cartOverlay';
        cartOverlay.onclick = closeCart;
        
        const cartDrawer = document.createElement('div');
        cartDrawer.className = 'cart-drawer';
        cartDrawer.id = 'cartDrawer';
        
        cartDrawer.innerHTML = `
            <div class="cart-header"><h3>🛒 Mi carrito</h3><button class="cart-close" onclick="closeCart()">✕</button></div>
            <div class="cart-items" id="cartItems">
                <div class="cart-empty"><div class="cart-empty-icon">🛒</div><div>Tu carrito está vacío</div></div>
            </div>
            <div class="cart-footer">
                <div class="cart-total"><span class="cart-total-label">Total estimado</span><span class="cart-total-price" id="cartTotal">$0 DOP</span></div>
                <button class="btn-checkout" onclick="window.location.href='pagar.html'">Ir a pagar</button>
            </div>
        `;
        
        document.body.appendChild(cartOverlay);
        document.body.appendChild(cartDrawer);
    }

    // 3. Inyectar botón de carrito en el Nav si no existe
    if (!document.querySelector('.cart-nav-btn')) {
        const userContainer = document.querySelector('.container-user');
        if (userContainer) {
            const navRight = document.createElement('div');
            navRight.className = 'nav-right';
            navRight.style.display = 'flex';
            navRight.style.alignItems = 'center';
            navRight.style.gap = '15px';
            
            const cartBtn = document.createElement('button');
            cartBtn.className = 'cart-nav-btn';
            cartBtn.setAttribute('onclick', 'openCart()');
            cartBtn.style.background = 'none';
            cartBtn.style.border = 'none';
            cartBtn.style.fontSize = '1.2rem';
            cartBtn.style.cursor = 'pointer';
            cartBtn.style.color = 'white';
            cartBtn.style.position = 'relative';
            cartBtn.innerHTML = '🛒 <span class="cart-badge" id="cartBadge" style="position:absolute; top:-5px; right:-10px; background:#e05252; color:white; font-size:0.7rem; padding:2px 6px; border-radius:10px; display:none;">0</span>';
            
            userContainer.parentNode.insertBefore(navRight, userContainer);
            navRight.appendChild(cartBtn);
            navRight.appendChild(userContainer);
        }
    }
}

// ========================================================
// FUNCIONES DEL CARRITO
// ========================================================

function saveCart() {
    localStorage.setItem('novamind_cart', JSON.stringify(cart));
}

function openCart() { 
    const drawer = document.getElementById('cartDrawer');
    const overlay = document.getElementById('cartOverlay');
    if(drawer) drawer.classList.add('open'); 
    if(overlay) overlay.classList.add('open'); 
}

function closeCart() { 
    const drawer = document.getElementById('cartDrawer');
    const overlay = document.getElementById('cartOverlay');
    if(drawer) drawer.classList.remove('open'); 
    if(overlay) overlay.classList.remove('open'); 
}

function addToCart(btn, name, price, icon, bg) {
    cart[name] ? cart[name].qty++ : (cart[name] = { name, price, icon, bg, qty: 1 });
    saveCart();
    renderCart();
    showToast('✅ "' + name + '" agregado al carrito');
    
    if (btn) {
        const originalText = btn.textContent;
        btn.textContent = '✓ Agregado'; 
        btn.classList.add('added');
        setTimeout(() => { 
            btn.textContent = originalText; 
            btn.classList.remove('added'); 
        }, 1300);
    }
}

function changeQty(name, delta) {
    if (!cart[name]) return;
    cart[name].qty += delta;
    if (cart[name].qty <= 0) delete cart[name];
    saveCart();
    renderCart();
}

function removeItem(name) { 
    delete cart[name]; 
    saveCart(); 
    renderCart(); 
}

function renderCart() {
    const items = Object.values(cart);
    const totalQty = items.reduce((s,i) => s + i.qty, 0);
    
    const badge = document.getElementById('cartBadge');
    if (badge) {
        badge.textContent = totalQty;
        badge.style.display = totalQty > 0 ? 'inline-block' : 'none';
        badge.classList.toggle('visible', totalQty > 0);
    }
    
    const itemsEl = document.getElementById('cartItems');
    if (!itemsEl) return;

    if (!items.length) {
        itemsEl.innerHTML = '<div class="cart-empty"><div class="cart-empty-icon">🛒</div><div>Tu carrito está vacío</div></div>';
        document.getElementById('cartTotal').textContent = '$0 DOP'; 
        return;
    }

    itemsEl.innerHTML = items.map(i => `
        <div class="cart-item">
            <div class="cart-item-img" style="background:${bgMap[i.bg]||'#d4eaf8'}">${i.icon}</div>
            <div class="cart-item-info">
                <div class="cart-item-name">${i.name}</div>
                <div class="cart-item-price">$${i.price.toLocaleString()} DOP</div>
                <div class="cart-item-qty">
                    <button class="qty-btn" onclick="changeQty('${i.name}',-1)">−</button>
                    <span class="qty-num">${i.qty}</span>
                    <button class="qty-btn" onclick="changeQty('${i.name}',1)">+</button>
                </div>
            </div>
            <button class="cart-item-remove" onclick="removeItem('${i.name}')">✕</button>
        </div>`
    ).join('');
    
    const total = items.reduce((s,i) => s + i.price * i.qty, 0);
    document.getElementById('cartTotal').textContent = '$' + total.toLocaleString() + ' DOP';
}

function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; 
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ========================================================
// FUNCIONES DE SESIÓN DE USUARIO
// ========================================================

function checkUserSession() {
    const userStr = localStorage.getItem('novaMindUser');
    if (!userStr) return; // No hay usuario iniciado

    try {
        const user = JSON.parse(userStr);
        // Buscar el contenedor del usuario en la barra de navegación
        const userContainer = document.querySelector('.container-user');
        
        if (userContainer && user.nombre) {
            // Reemplazar el ícono con el nombre y un botón de cerrar sesión
            // Obtenemos solo el primer nombre
            const primerNombre = user.nombre.split(' ')[0];
            
            userContainer.innerHTML = `
                <div class="user-dropdown" style="position: relative; display: inline-block;">
                    <a href="#" onclick="toggleUserMenu(event)" style="text-decoration: none; display: flex; align-items: center; gap: 8px; color: white; font-weight: 500;">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(255,255,255,0.2); color: white; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 14px; border: 1px solid white;">
                            ${primerNombre.charAt(0).toUpperCase()}
                        </div>
                        Hola, ${primerNombre} ▾
                    </a>
                    <div id="userMenu" style="display: none; position: absolute; right: 0; top: 100%; background: white; box-shadow: 0 4px 12px rgba(0,0,0,0.15); border-radius: 8px; padding: 8px 0; min-width: 150px; z-index: 1000; margin-top: 10px;">
                        <a href="#" onclick="logout()" style="display: block; padding: 8px 16px; color: #d9534f; text-decoration: none; font-size: 14px;">Cerrar Sesión</a>
                    </div>
                </div>
            `;
        }
    } catch (e) {
        console.error("Error al leer usuario de localStorage", e);
    }
}

function toggleUserMenu(e) {
    e.preventDefault();
    const menu = document.getElementById('userMenu');
    if (menu) {
        menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    }
}

function logout() {
    localStorage.removeItem('novaMindUser');
    window.location.reload(); // Recargar la página
}

// Cerrar el menú si se hace clic afuera
document.addEventListener('click', function(event) {
    const isClickInside = event.target.closest('.user-dropdown');
    const menu = document.getElementById('userMenu');
    if (menu && !isClickInside) {
        menu.style.display = 'none';
    }
});

// ========================================================
// INICIALIZACIÓN
// ========================================================
window.addEventListener('DOMContentLoaded', () => {
    injectGlobalUI();
    renderCart();
    checkUserSession();
});
