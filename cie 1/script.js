const firebaseConfig = {
    apiKey: "AIzaSyCEjpzxkabTEirN09uXRww7K0cpudavGSE",
    authDomain: "melt-and-magic-chocolates-7.firebaseapp.com",
    projectId: "melt-and-magic-chocolates-7",
    storageBucket: "melt-and-magic-chocolates-7.firebasestorage.app",
    messagingSenderId: "213494094411",
    appId: "1:213494094411:web:8fe9cdb27087462ef6cbce"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();
const MERCHANT_UPI_ID = "swetajadav256-1@okicici";
const ADMIN_ID = "admin";
const ADMIN_PASS = "admin123";

let currentUser = JSON.parse(localStorage.getItem("mm_current_user")) || null;
let isAdminLoggedIn = sessionStorage.getItem("mm_admin_auth") === "true";
let cart = JSON.parse(localStorage.getItem("mm_cart")) || [];
let unsubscribeUsers = null;
let unsubscribeOrders = null;
let unsubscribeActivity = null;

function getCurrentPage() {
    const file = window.location.pathname.split("/").pop();
    return file || "index.html";
}

function getDeviceSummary() {
    const ua = navigator.userAgent || "Unknown Device";
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    const platform = isMobile ? "Mobile" : "Desktop";
    return `${platform} • ${ua.slice(0, 48)}`;
}

async function logUserActivity(action, details) {
    const phone = currentUser && currentUser.phone ? currentUser.phone : "Guest";
    const phoneDocId = phone.replace(/^\+91/, "") || "guest";

    try {
        await db.collection("admin_activity").add({
            userPhone: phone,
            action,
            details,
            device: getDeviceSummary(),
            timestampStr: new Date().toLocaleString(),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        if (currentUser && currentUser.phone) {
            const summaryItems = cart.length
                ? cart.map((i) => `${i.name} (x${i.qty})`).join(", ")
                : "None";

            await db.collection("admin_users").doc(phoneDocId).set(
                {
                    phone: currentUser.phone,
                    lastSeenTime: new Date().toLocaleString(),
                    lastDevice: getDeviceSummary(),
                    likedOrCartItems: summaryItems,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                },
                { merge: true }
            );
        }
    } catch (error) {
        console.error("Activity sync error:", error);
    }
}

window.addEventListener("DOMContentLoaded", () => {
    if (window.lucide) lucide.createIcons();

    const page = getCurrentPage();

    if (page === "menu.html" || page === "checkout.html") {
        if (!currentUser || !currentUser.phone) {
            window.location.href = "index.html";
            return;
        }
    }

    if (page === "admin.html") {
        if (!isAdminLoggedIn) {
            window.location.href = "index.html";
            return;
        }
        renderAdminDashboard();
    }

    if (page === "index.html") {
        initBackgroundSlider();
    }

    syncHeaderUserDisplay();
    updateCartUI();
});

/* ---------------- LOGIN GATEWAY (index.html) ---------------- */

function selectLoginRole(role) {
    const choiceBox = document.getElementById("roleChoiceContainer");
    const userBox = document.getElementById("userLoginFormContainer");
    const adminBox = document.getElementById("adminLoginFormContainer");

    if (choiceBox) choiceBox.classList.add("hidden");
    if (role === "user" && userBox) {
        userBox.classList.remove("hidden");
    } else if (role === "admin" && adminBox) {
        adminBox.classList.remove("hidden");
    }
}

function resetRoleChoice() {
    const choiceBox = document.getElementById("roleChoiceContainer");
    const userBox = document.getElementById("userLoginFormContainer");
    const adminBox = document.getElementById("adminLoginFormContainer");
    const err = document.getElementById("adminErrorMsg");

    if (userBox) userBox.classList.add("hidden");
    if (adminBox) adminBox.classList.add("hidden");
    if (err) err.classList.add("hidden");
    if (choiceBox) choiceBox.classList.remove("hidden");
}

async function loginWithPhone(e) {
    e.preventDefault();
    const phoneInput = document.getElementById("userPhoneInput").value.trim();
    if (!/^[6-9][0-9]{9}$/.test(phoneInput)) {
        return alert("Please enter a valid 10-digit Indian mobile number.");
    }

    sessionStorage.removeItem("mm_admin_auth");
    isAdminLoggedIn = false;

    const phoneNumber = "+91" + phoneInput;
    const nowStr = new Date().toLocaleString();
    currentUser = { phone: phoneNumber, loginTime: nowStr };
    localStorage.setItem("mm_current_user", JSON.stringify(currentUser));

    try {
        await db.collection("admin_users").doc(phoneInput).set(
            {
                phone: phoneNumber,
                loginTime: nowStr,
                lastSeenTime: nowStr,
                loginCount: firebase.firestore.FieldValue.increment(1),
                lastDevice: getDeviceSummary(),
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            },
            { merge: true }
        );

        await logUserActivity("USER LOGIN", `Logged in with ${phoneNumber}`);
    } catch (error) {
        console.error("Error saving user login to Firestore:", error);
    }

    window.location.href = "menu.html";
}

function handleAdminLogin(e) {
    e.preventDefault();
    const enteredId = document.getElementById("adminIdInput").value.trim();
    const enteredPass = document.getElementById("adminPassInput").value.trim();

    if (enteredId === ADMIN_ID && enteredPass === ADMIN_PASS) {
        localStorage.removeItem("mm_current_user");
        currentUser = null;
        sessionStorage.setItem("mm_admin_auth", "true");
        window.location.href = "admin.html";
    } else {
        const err = document.getElementById("adminErrorMsg");
        if (err) err.classList.remove("hidden");
    }
}

function initBackgroundSlider() {
    const slides = document.querySelectorAll(".slide");
    if (!slides.length) return;
    let idx = 0;
    setInterval(() => {
        slides[idx].classList.remove("active-slide");
        idx = (idx + 1) % slides.length;
        slides[idx].classList.add("active-slide");
    }, 5000);
}

/* ---------------- USER SESSION, LIKED/CART ITEMS & MENU ---------------- */

function syncHeaderUserDisplay() {
    const phoneEl = document.getElementById("userPhoneDisplay");
    if (phoneEl && currentUser && currentUser.phone) {
        phoneEl.innerText = currentUser.phone;
    }
}

async function logoutUser() {
    if (currentUser && currentUser.phone) {
        await logUserActivity("USER LOGOUT", `Logged out (${currentUser.phone})`);
    }
    localStorage.removeItem("mm_current_user");
    currentUser = null;
    window.location.href = "index.html";
}

async function addToCart(itemName, price, btnEl) {
    const existing = cart.find((item) => item.name === itemName);
    if (existing) existing.qty += 1;
    else cart.push({ name: itemName, price, qty: 1 });

    saveCart();
    updateCartUI();

    if (btnEl) {
        const originalHTML = btnEl.innerHTML;
        btnEl.innerText = "Added ✓";
        setTimeout(() => {
            btnEl.innerHTML = originalHTML;
        }, 700);
    }

    await logUserActivity("LIKED / ADDED ITEM", `${itemName} (₹${price})`);
}

async function updateCartQty(index, change) {
    const targetItem = cart[index];
    if (!targetItem) return;

    const itemName = targetItem.name;
    targetItem.qty += change;
    if (targetItem.qty <= 0) {
        cart.splice(index, 1);
        await logUserActivity("REMOVED ITEM", itemName);
    } else {
        await logUserActivity("QTY UPDATED", `${itemName} -> Qty: ${targetItem.qty}`);
    }

    saveCart();
    updateCartUI();
}

function saveCart() {
    localStorage.setItem("mm_cart", JSON.stringify(cart));
}

function updateCartUI() {
    const badge = document.getElementById("cartCountBadge");
    const barCount = document.getElementById("barItemCount");
    const barTotal = document.getElementById("barTotalAmount");
    const grandTotal = document.getElementById("cartGrandTotal");
    const container = document.getElementById("cartItemsContainer");

    const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (badge) badge.innerText = totalCount;
    if (barCount) barCount.innerText = totalCount;
    if (barTotal) barTotal.innerText = totalAmount;
    if (grandTotal) grandTotal.innerText = totalAmount;

    if (!container) return;

    if (cart.length === 0) {
        container.innerHTML = '<p class="text-center text-xs text-stone-400 py-8">Your cart is empty. <a href="menu.html" class="text-[#D4AF37] underline">Browse chocolates</a></p>';
    } else {
        container.innerHTML = cart
            .map(
                (item, index) => `
            <div class="flex justify-between items-center bg-[#0A0502] p-4 rounded-2xl border border-stone-800">
                <div>
                    <p class="text-xs font-bold text-white">${item.name}</p>
                    <p class="text-[11px] font-mono text-[#D4AF37] mt-0.5">₹${item.price} x ${item.qty} = ₹${item.price * item.qty}</p>
                </div>
                <div class="flex items-center gap-3">
                    <button type="button" onclick="updateCartQty(${index}, -1)" class="w-7 h-7 bg-[#1D0F06] text-stone-300 rounded-lg font-bold border border-[#D4AF37]/30 hover:bg-[#D4AF37] hover:text-black transition">-</button>
                    <span class="text-xs font-mono font-bold text-white px-1">${item.qty}</span>
                    <button type="button" onclick="updateCartQty(${index}, 1)" class="w-7 h-7 bg-[#1D0F06] text-stone-300 rounded-lg font-bold border border-[#D4AF37]/30 hover:bg-[#D4AF37] hover:text-black transition">+</button>
                </div>
            </div>
        `
            )
            .join("");
    }
}

/* ---------------- CHECKOUT & PAYMENT (checkout.html) ---------------- */

async function proceedToPayment() {
    if (cart.length === 0) return alert("Your cart is empty. Please add chocolates from the menu first.");
    const name = document.getElementById("custName").value.trim();
    const address = document.getElementById("custAddress").value.trim();
    if (!name || !address) return alert("Please enter your full name and delivery address.");

    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const upiUrl = `upi://pay?pa=${MERCHANT_UPI_ID}&pn=MeltAndMagic&am=${totalAmount}&cu=INR`;

    document.getElementById("qrCodeImage").src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiUrl)}`;
    document.getElementById("qrPayAmount").innerText = totalAmount;
    document.getElementById("displayUpiId").innerText = MERCHANT_UPI_ID;

    document.getElementById("cartStep").classList.add("hidden");
    document.getElementById("paymentStep").classList.remove("hidden");

    await logUserActivity("CHECKOUT STARTED", `Amount: ₹${totalAmount} • Name: ${name}`);
}

function backToCartStep() {
    document.getElementById("paymentStep").classList.add("hidden");
    document.getElementById("cartStep").classList.remove("hidden");
}

async function confirmOrder() {
    const utr = document.getElementById("utrInput").value.trim();
    if (!/^[0-9]{12}$/.test(utr)) {
        return alert("Please enter a valid 12-digit numeric UTR / transaction reference.");
    }

    const name = document.getElementById("custName").value.trim();
    const address = document.getElementById("custAddress").value.trim();
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const itemsText = cart.map((i) => `${i.name} (x${i.qty})`).join(", ");
    const orderId = "MM-" + Math.floor(100000 + Math.random() * 900000);

    const newOrder = {
        orderId,
        customerPhone: currentUser ? currentUser.phone : "N/A",
        customerName: name,
        address,
        items: itemsText,
        totalAmount,
        utr,
        device: getDeviceSummary(),
        timestamp: new Date().toLocaleString(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
        await db.collection("admin_orders").doc(orderId).set(newOrder);
    } catch (error) {
        console.error("Error saving order to Firestore:", error);
    }

    cart = [];
    saveCart();
    updateCartUI();

    await logUserActivity("PURCHASED ORDER", `${orderId}: ${itemsText} (₹${totalAmount}, UTR: ${utr})`);

    document.getElementById("displayOrderId").innerText = orderId;
    document.getElementById("paymentStep").classList.add("hidden");
    document.getElementById("successStep").classList.remove("hidden");
}

/* ---------------- ADMIN CONSOLE (admin.html) ---------------- */

function logoutAdmin() {
    if (unsubscribeUsers) unsubscribeUsers();
    if (unsubscribeOrders) unsubscribeOrders();
    if (unsubscribeActivity) unsubscribeActivity();
    sessionStorage.removeItem("mm_admin_auth");
    window.location.href = "index.html";
}

function renderAdminDashboard() {
    if (unsubscribeUsers) unsubscribeUsers();
    if (unsubscribeOrders) unsubscribeOrders();
    if (unsubscribeActivity) unsubscribeActivity();

    unsubscribeUsers = db.collection("admin_users").onSnapshot((snapshot) => {
        const users = [];
        snapshot.forEach((doc) => users.push(doc.data()));

        document.getElementById("statTotalUsers").innerText = users.length;
        document.getElementById("adminUsersTable").innerHTML = users.length
            ? users
                  .map(
                      (u) => `
                <tr>
                    <td class="p-4 font-bold text-white">${u.phone || ""}</td>
                    <td class="p-4 font-mono text-[#D4AF37]">${u.loginCount || 1}</td>
                    <td class="p-4 text-stone-200">${u.likedOrCartItems || "None"}</td>
                    <td class="p-4 text-stone-400 text-[11px]">${u.lastSeenTime || u.loginTime || ""}<br><span class="text-stone-500">${u.lastDevice || ""}</span></td>
                </tr>
            `
                  )
                  .join("")
            : '<tr><td colspan="4" class="p-4 text-center text-stone-500">No user records yet</td></tr>';
    });

    unsubscribeOrders = db.collection("admin_orders").onSnapshot((snapshot) => {
        const orders = [];
        snapshot.forEach((doc) => orders.push(doc.data()));

        document.getElementById("statTotalOrders").innerText = orders.length;
        const revenue = orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
        document.getElementById("statTotalRevenue").innerText = "₹" + revenue;

        document.getElementById("adminOrdersTable").innerHTML = orders.length
            ? orders
                  .map(
                      (o) => `
                <tr>
                    <td class="p-4 font-mono font-bold text-[#D4AF37]">${o.orderId}</td>
                    <td class="p-4 text-white">${o.customerName}<br><span class="text-[10px] text-stone-400">${o.customerPhone}</span></td>
                    <td class="p-4 text-stone-300">${o.items}</td>
                    <td class="p-4 font-mono font-bold text-emerald-400">₹${o.totalAmount}</td>
                    <td class="p-4 text-stone-400">${o.address}</td>
                    <td class="p-4 font-mono font-bold text-amber-400">${o.utr}</td>
                </tr>
            `
                  )
                  .join("")
            : '<tr><td colspan="6" class="p-4 text-center text-stone-500">No orders purchased yet</td></tr>';
    });

    unsubscribeActivity = db
        .collection("admin_activity")
        .orderBy("createdAt", "desc")
        .limit(100)
        .onSnapshot((snapshot) => {
            const logs = [];
            snapshot.forEach((doc) => logs.push(doc.data()));

            document.getElementById("statTotalActivities").innerText = logs.length;
            document.getElementById("adminActivityTable").innerHTML = logs.length
                ? logs
                      .map(
                          (a) => `
                    <tr>
                        <td class="p-4 text-stone-400 whitespace-nowrap">${a.timestampStr || ""}</td>
                        <td class="p-4 font-mono font-bold text-white">${a.userPhone || "Guest"}</td>
                        <td class="p-4 font-bold text-[#D4AF37] whitespace-nowrap">${a.action || ""}</td>
                        <td class="p-4 text-stone-200">${a.details || ""}</td>
                        <td class="p-4 text-stone-500 text-[11px]">${a.device || ""}</td>
                    </tr>
                `
                      )
                      .join("")
                : '<tr><td colspan="5" class="p-4 text-center text-stone-500">No user activity logged yet</td></tr>';
        });
}

async function clearAllData() {
    if (!confirm("Purge all Firestore order records?")) return;
    try {
        const snap = await db.collection("admin_orders").get();
        const batch = db.batch();
        snap.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
    } catch (error) {
        console.error("Failed to purge orders:", error);
    }
}