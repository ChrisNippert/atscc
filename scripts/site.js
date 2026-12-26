/*
 * Shared bits for every page: the nav bar, footer, ordinal helper and tooltips.
 */

const NAV_LINKS = [
    ["index.html", "Home"],
    ["archives.html", "Archives"],
    ["resources.html", "Resources"],
    ["statistics.html", "Statistics"],
]

function ordinal(n) {
    const mod100 = n % 100
    if (mod100 >= 11 && mod100 <= 13) return n + "th"
    return n + (({ 1: "st", 2: "nd", 3: "rd" })[n % 10] ?? "th")
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
}

function buildNav() {
    let here = location.pathname.split("/").pop() || "index.html"
    if (here === "statistics_year.html") here = "statistics.html"
    const nav = document.getElementById("site-nav")
    if (!nav) return
    nav.className = "site-nav"
    nav.innerHTML = `<a class="brand" href="index.html">ATSCC</a><div class="links">` +
        NAV_LINKS.map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ""}>${label}</a>`).join("") +
        `</div>`
}

/* Tooltips: any element with data-tip="text" (hover, keyboard focus, or tap). */
function setupTooltips() {
    const tip = document.createElement("div")
    tip.id = "tip"
    tip.setAttribute("role", "tooltip")
    document.body.appendChild(tip)

    const place = (x, y) => {
        const r = tip.getBoundingClientRect()
        const left = Math.min(Math.max(8, x - r.width / 2), window.innerWidth - r.width - 8)
        const top = y - r.height - 14 < 8 ? y + 18 : y - r.height - 14
        tip.style.left = left + "px"
        tip.style.top = top + "px"
    }
    const show = (el, x, y) => {
        tip.innerHTML = el.dataset.tip
        tip.classList.add("show")
        place(x, y)
    }
    const hide = () => tip.classList.remove("show")

    document.addEventListener("pointerover", e => {
        const el = e.target.closest?.("[data-tip]")
        if (el && e.pointerType !== "touch") show(el, e.clientX, e.clientY); else if (e.pointerType !== "touch") hide()
    })
    document.addEventListener("pointermove", e => {
        if (e.pointerType !== "touch" && tip.classList.contains("show") && e.target.closest?.("[data-tip]")) place(e.clientX, e.clientY)
    })
    document.addEventListener("pointerdown", e => {
        const el = e.target.closest?.("[data-tip]")
        if (el && e.pointerType === "touch") show(el, e.clientX, e.clientY); else hide()
    })
    document.addEventListener("focusin", e => {
        const el = e.target.closest?.("[data-tip]")
        if (!el) return hide()
        const r = el.getBoundingClientRect()
        show(el, r.left + r.width / 2, r.top)
    })
    document.addEventListener("focusout", hide)
    window.addEventListener("scroll", hide, { passive: true })
}

/* Segmented switches (e.g. History/Rules on the home page): .switch[data-for=id] buttons with data-show. */
function setupSwitches() {
    document.querySelectorAll(".switch").forEach(sw => {
        sw.addEventListener("click", e => {
            const b = e.target.closest("[data-show]")
            if (!b) return
            document.getElementById(sw.dataset.for).dataset.active = b.dataset.show
            sw.querySelectorAll("[data-show]").forEach(x => x.setAttribute("aria-selected", x === b))
        })
    })
}

document.addEventListener("DOMContentLoaded", () => {
    setupSwitches()
    buildNav()
    setupTooltips()
})
