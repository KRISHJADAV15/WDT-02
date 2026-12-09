document.addEventListener("DOMContentLoaded", () => {
    const darkBtn = document.getElementById("darkModeToggle");
    const searchBtn = document.getElementById("searchToggle");
    const searchBar = document.getElementById("searchBar");
    const searchInput = document.getElementById("siteSearchInput");
    const searchForm = document.getElementById("siteSearchForm");

    // Restore saved dark mode state
    if (localStorage.getItem("torquelineDarkMode") === "on") {
        document.body.classList.add("dark-mode");
        if (darkBtn) darkBtn.textContent = "Light Mode";
    }

    if (darkBtn) {
        darkBtn.addEventListener("click", () => {
            const isDark = document.body.classList.toggle("dark-mode");
            localStorage.setItem("torquelineDarkMode", isDark ? "on" : "off");
            darkBtn.textContent = isDark ? "Light Mode" : "Dark Mode";
        });
    }

    if (searchBtn && searchBar && searchInput) {
        searchBtn.addEventListener("click", () => {
            const isOpen = searchBar.classList.toggle("open");
            if (isOpen) searchInput.focus();
        });
    }

    if (searchForm && searchInput) {
        searchForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const q = searchInput.value.trim().toLowerCase();
            if (!q) return;

            if (q.includes("roxx") || q.includes("earth") || q.includes("rwd") || q.includes("dark") || q.includes("jimny") || q.includes("scorpio") || q.includes("fortuner") || q.includes("4x4") || q.includes("edition")) {
                window.location.href = "divisions.html";
            } else if (q.includes("photo") || q.includes("gallery") || q.includes("build") || q.includes("alloy") || q.includes("bumper")) {
                window.location.href = "gallery.html";
            } else if (q.includes("about") || q.includes("rajkot") || q.includes("lift")) {
                window.location.href = "about.html";
            } else if (q.includes("login") || q.includes("sign in")) {
                window.location.href = "login.html";
            } else if (q.includes("register") || q.includes("club")) {
                window.location.href = "register.html";
            } else if (q.includes("contact") || q.includes("book") || q.includes("quote")) {
                window.location.href = "contact.html";
            } else {
                window.location.href = "divisions.html";
            }
        });
    }
});