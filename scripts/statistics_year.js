/*
 * Displays the statistics for a given year on the statistics_year.html page (?year=YYYY).
 * One dot plot per year (replaces Kmek's Plotly box plots, at the user's request); hand-drawn SVG, no libraries.
 */

const urlParams = new URLSearchParams(window.location.search)
const latestYear = sortedData.years.at(-1)
// Default to the latest year when there is no (valid) ?year
const requestedYear = sortedData.years.includes(urlParams.get("year")) ? urlParams.get("year") : latestYear

// Same person colours as the statistics page
const PALETTE = ["#c1121f", "#165b33", "#c9971c", "#4a78b5", "#8a4f9e", "#e07b39", "#2a9d9d", "#a0527c", "#6b7a2a", "#5b5b8f", "#1b998b", "#7a6c5d", "#d1495b", "#3d5a80"]
const colorOf = Object.fromEntries(sortedData.participants.map((p, i) => [p, PALETTE[i % PALETTE.length]]))

const pageDiv = document.getElementById("year-content")
const chips = document.getElementById("year-chips")
chips.innerHTML = sortedData.years.toReversed().map(y => `<button class="chip" role="tab" data-year="${y}">${y}</button>`).join("")
chips.addEventListener("click", e => {
    const y = e.target.closest("[data-year]")?.dataset.year
    if (y) showYear(y)
})

function showYear(year) {
    history.replaceState(null, "", "?year=" + year)
    chips.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-selected", c.dataset.year === year))
    document.title = `ATSCC - Statistics for ${year}`
    document.getElementById("statsTitle").textContent = "Statistics for " + year

    // Show table of data for that year
    pageDiv.innerHTML = `<div id="tables-div"></div>`
    createTable(document.getElementById("tables-div"), year, false)

    const yearData = sortedData.allRows.filter(o => o.year == year)
    const yearDataValid = yearData.filter(o => o.isNumeric)

    if (yearDataValid.length === 0) {
        pageDiv.innerHTML += `<div class="note">No numeric cuts were recorded for ${year}, so there is no plot.</div>`
        return
    }
    pageDiv.insertAdjacentHTML("beforeend", `<section class="card"><h2>Cuts by person</h2><div class="chart" id="plot"></div><p class="stat-note" id="plot-note"></p></section>`)
    const d = sortedData[year]
    const rows = d.standings.map((person, i) => ({ person, place: i + 1, cuts: d.data[person].cuts, best: d.data[person].bestCut }))
    mountPlot(document.getElementById("plot"), w => dotPlot(w, year, rows, yearDataValid.map(o => o.cut)))
    document.getElementById("plot-note").innerHTML =
        "Big dot: best cut. Small dots: other cuts. Crosses at the right: DQ, unknown (?) or skipped (-) rounds. Thinner is further left."
}

function niceTicks(lo, hi, want = 5) {
    const raw = (hi - lo) / want
    const mag = Math.pow(10, Math.floor(Math.log10(raw)))
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)
    const ticks = []
    for (let t = Math.ceil(lo / step - 1e-9) * step; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(6))
    return ticks
}

/* Render fn(width) now and whenever the width changes. */
function mountPlot(el, fn) {
    let last = 0
    const draw = () => {
        const w = Math.max(300, Math.floor(el.clientWidth))
        if (w === last) return
        last = w
        el.innerHTML = fn(w)
    }
    draw()
    if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(draw)).observe(el)
}

function dotPlot(w, year, rows, allCuts) {
    const tipAttr = html => `data-tip="${escapeHtml(html)}" tabindex="0"`
    const rowH = 30, top = 24, axisH = 34
    const labelW = Math.min(118, Math.round(w * 0.3)), xcolW = 46
    const m = { l: labelW, r: xcolW + 8 }
    const maxLabel = Math.floor((labelW - 8) / 6.6)
    const lo = Math.floor(Math.min(...allCuts) * 2 - 0.5) / 2, hi = Math.ceil(Math.max(...allCuts) * 2 + 0.5) / 2
    const X = v => m.l + (v - lo) / (hi - lo) * (w - m.l - m.r)
    const all = [{ person: "All", cuts: allCuts, faint: true }, ...rows]
    const h = top + all.length * rowH + axisH
    let s = ""
    niceTicks(lo, hi, w < 480 ? 4 : 7).forEach(t => {
        s += `<line class="gridline" x1="${X(t)}" x2="${X(t)}" y1="${top - 6}" y2="${h - axisH + 4}"/><text class="tick" x="${X(t)}" y="${h - axisH + 18}" text-anchor="middle">${t}</text>`
    })
    s += `<text class="tick" x="${(m.l + w - m.r) / 2}" y="${h - 4}" text-anchor="middle">cut thickness (mm)</text>`
    s += `<text class="tick" x="${w - xcolW / 2 - 4}" y="${top - 8}" text-anchor="middle">DQ</text>`
    all.forEach((r, i) => {
        const cy = top + i * rowH + rowH / 2
        if (i % 2 === 1) s += `<rect x="0" y="${cy - rowH / 2}" width="${w}" height="${rowH}" fill="#165b33" opacity=".04"/>`
        const name = r.person.length > maxLabel ? r.person.slice(0, maxLabel - 1) + "\u2026" : r.person
        const label = r.faint ? "All" : `${r.place}. ${name}`
        s += `<text x="6" y="${cy + 4}" font-size="12" ${r.faint ? 'class="tick"' : `font-weight="700"`}>${escapeHtml(label)}</text>`
        const color = r.faint ? "#5f6f68" : colorOf[r.person]
        const best = r.faint ? NaN : r.best
        let marks = 0
        r.cuts.forEach((c, n) => {
            if (typeof c === "number") {
                const isBest = c === best
                const t = `<strong>${escapeHtml(r.person)}</strong>, round ${n + 1}: ${c.toFixed(2)} mm${isBest ? " (best)" : ""}`
                if (r.faint) s += `<circle cx="${X(c)}" cy="${cy}" r="3" fill="${color}" opacity=".35"/>`
                else s += `<circle class="hit" cx="${X(c)}" cy="${cy}" r="${isBest ? 7 : 4.5}" fill="${color}" opacity="${isBest ? 1 : .5}" stroke="${isBest ? "#fff" : "none"}" stroke-width="2" ${tipAttr(t)}/>`
                if (isBest) {
                    const lx = Math.min(Math.max(X(c), m.l + 14), w - m.r - 14)
                    s += `<text x="${lx}" y="${cy - 10}" text-anchor="middle" font-size="10.5" font-weight="700" pointer-events="none">${c.toFixed(2)}</text>`
                }
            } else if (!r.faint) {
                const x = w - xcolW + marks * 11 - 2, label = c === "DQ" ? "DQ" : c === "?" ? "unknown" : "skipped"
                s += `<g class="hit" ${tipAttr(`<strong>${escapeHtml(r.person)}</strong>, round ${n + 1}: ${label}`)}><rect x="${x - 5}" y="${cy - 9}" width="11" height="18" fill="transparent"/><path d="M${x - 3} ${cy - 3}l6 6m0-6l-6 6" stroke="#8a9a94" stroke-width="1.8" stroke-linecap="round"/></g>`
                marks++
            }
        })
    })
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Dot plot of every cut in ${year}, one row per person">${s}</svg>`
}

showYear(requestedYear)
