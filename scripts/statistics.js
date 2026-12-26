/*
 * Statistics page: everything is derived from sortedData (data.js) and drawn as inline SVG.
 *
 * The years are irregular, and we never invent numbers for them:
 *   "best"      - only each person's best cut was recorded (2019)
 *   "standings" - only the final order was recorded, no cuts (2020, 2021)
 *   "full"      - every round recorded (2022 onward)
 * A standings override (2024's sudden death) is detected when the winner did not have the thinnest cut.
 */

/* ------------------------------------------------------------------ model */

const PALETTE = ["#b8372c", "#2f6b4f", "#d99a2b", "#4a78b5", "#8a4f9e", "#e07b39", "#2a9d9d", "#a0527c", "#6b7a2a", "#5b5b8f", "#1b998b", "#7a6c5d", "#d1495b", "#3d5a80"]
const colorOf = Object.fromEntries(sortedData.participants.map((p, i) => [p, PALETTE[i % PALETTE.length]]))
const fmt = x => x.toFixed(2)
const mm = x => fmt(x) + " mm"
const sum = xs => xs.reduce((a, b) => a + b, 0)
const tip = html => `data-tip="${escapeHtml(html)}" tabindex="0"`
const E = escapeHtml

function kindOf(year) {
    const y = sortedData[year]
    if (!y.data) return "standings"
    return Object.values(y.data).every(p => p.cuts.length === 1) ? "best" : "full"
}

const years = sortedData.years.map(y => {
    const d = sortedData[y]
    const kind = kindOf(y)
    const bests = d.data ? d.participants.map(p => ({ person: p, cut: d.data[p].bestCut })).filter(o => Number.isFinite(o.cut)) : []
    const thinnest = bests.length ? bests.reduce((a, b) => (b.cut < a.cut ? b : a)) : null
    return {
        year: y, n: +y, kind, standings: d.standings, note: d.note, data: d.data, thinnest,
        winner: d.standings[0],
        // winner did not cut the thinnest: the standings were overridden (sudden death)
        override: !!(thinnest && d.standings[0] !== thinnest.person && d.data[d.standings[0]].bestCut !== thinnest.cut),
    }
})
const yearInfo = Object.fromEntries(years.map(y => [y.year, y]))

const people = sortedData.participants.map(name => {
    const entries = years.filter(y => y.standings.includes(name)).map(y => {
        const d = y.data?.[name]
        return { year: y.year, kind: y.kind, place: y.standings.indexOf(name) + 1, size: y.standings.length, best: d && Number.isFinite(d.bestCut) ? d.bestCut : NaN, cuts: d?.cuts ?? [] }
    })
    const withBest = entries.filter(e => Number.isFinite(e.best))
    const full = entries.filter(e => e.kind === "full")
    const fullNumeric = full.flatMap(e => e.cuts.filter(c => typeof c === "number"))
    const dqs = full.flatMap(e => e.cuts).filter(c => c === "DQ").length
    const bestEntry = withBest.length ? withBest.reduce((a, b) => (b.best < a.best ? b : a)) : null
    return {
        name, entries, withBest,
        wins: entries.filter(e => e.place === 1).length,
        podiums: entries.filter(e => e.place <= 3).length,
        bestEver: bestEntry?.best ?? NaN, bestYear: bestEntry?.year,
        avgBest: withBest.length ? mean(withBest.map(e => e.best)) : NaN,
        avgCut: fullNumeric.length ? mean(fullNumeric) : NaN,
        worst: fullNumeric.length ? max(fullNumeric) : NaN,
        attempts: fullNumeric.length + dqs, dqs,
        failRate: fullNumeric.length + dqs ? dqs / (fullNumeric.length + dqs) : NaN,
    }
})
const personByName = Object.fromEntries(people.map(p => [p.name, p]))

/* ------------------------------------------------------------------ chart helpers */

function niceTicks(lo, hi, want = 5) {
    const raw = (hi - lo) / want
    const mag = Math.pow(10, Math.floor(Math.log10(raw)))
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)
    const ticks = []
    for (let t = Math.ceil(lo / step - 1e-9) * step; t <= hi + 1e-9; t += step) ticks.push(+t.toFixed(6))
    return ticks
}

/* Render fn(width) into el now and whenever its width changes (phones rotating, window resizing). */
function mount(el, fn) {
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

const svg = (w, h, inner, label) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${E(label)}">${inner}</svg>`

/* ------------------------------------------------------------------ header and notes */

function renderHeader() {
    const dataYears = years.filter(y => y.kind !== "standings")
    document.getElementById("stats-sub").textContent =
        `${people.length} competitors over ${years.length} recorded years (${years[0].year} to ${years.at(-1).year}). All cuts in millimetres; thinner wins.`
    const lines = years.filter(y => y.kind !== "full" || y.override || y.note).map(y => {
        if (y.kind === "best") return `${y.year}: only each person's best cut was recorded, so there are no per-round numbers.`
        if (y.kind === "standings") return `${y.year}: standings only, no cuts were recorded.${y.standings.length === 1 ? " Only the winner is on record." : ""}`
        return `${y.year}: ${y.note ?? ""}${y.override ? ` ${y.winner} is recorded as the winner.` : ""}`
    })
    const box = document.createElement("details")
    box.className = "note"
    box.open = !window.matchMedia("(max-width: 700px)").matches
    box.innerHTML = `<summary>Reading the numbers: how the irregular years are handled</summary>` + lines.map(l => `<p>${E(l)}</p>`).join("")
    document.querySelector(".hero").after(box)
}

/* ------------------------------------------------------------------ leaderboard */

function renderLeaderboard() {
    const cols = [
        { key: "name", label: "Person", get: p => p.name, text: true },
        { key: "wins", label: "Wins", get: p => p.wins },
        { key: "podiums", label: "Podiums", get: p => p.podiums },
        { key: "bestEver", label: "Best cut", get: p => p.bestEver, asc: true },
        { key: "avgBest", label: "Avg best cut", get: p => p.avgBest, asc: true },
        { key: "years", label: "Years", get: p => p.entries.length },
    ]
    let sort = { key: "wins", dir: -1 }
    const cmpNum = (a, b) => (Number.isNaN(a) ? 1 : Number.isNaN(b) ? -1 : a - b)
    const host = document.getElementById("lb-host")
    const maxWins = Math.max(1, ...people.map(p => p.wins))

    function draw() {
        const col = cols.find(c => c.key === sort.key)
        const rows = people.toSorted((a_, b_) => {
            const b = b_, a = a_
            const va = col.get(a_), vb = col.get(b_)
            let r = col.text ? va.localeCompare(vb) * sort.dir
                : Number.isNaN(va) ? 1 : Number.isNaN(vb) ? -1 : (va - vb) * sort.dir
            if (r) return r
            return b.wins - a.wins || b.podiums - a.podiums || cmpNum(a.bestEver, b.bestEver) || a.name.localeCompare(b.name)
        })
        host.innerHTML = `<table class="data sortable leader"><thead><tr>${cols.map(c =>
            `<th scope="col" data-key="${c.key}" class="${c.text ? "" : "num"}" tabindex="0" role="button"${sort.key === c.key ? ` aria-sort="${sort.dir === 1 ? "ascending" : "descending"}"` : ""}>${c.label}</th>`).join("")}</tr></thead><tbody>${rows.map((p, i) => `
            <tr>
                <td class="name"><span style="color:${colorOf[p.name]}">&#9679;</span> <a href="?person=${encodeURIComponent(p.name)}">${E(p.name)}</a></td>
                <td class="num" data-label="Wins"><svg class="winbar" width="${maxWins * 9 + 2}" height="10" aria-hidden="true" style="vertical-align:middle;margin-right:6px"><rect x="0" y="1" width="${p.wins * 9}" height="8" rx="3" fill="${colorOf[p.name]}"/></svg>${p.wins}</td>
                <td class="num" data-label="Podiums">${p.podiums}</td>
                <td class="num" data-label="Best cut">${Number.isFinite(p.bestEver) ? `<span class="best">${fmt(p.bestEver)}</span> <small>(${p.bestYear})</small>` : "&ndash;"}</td>
                <td class="num" data-label="Avg best cut">${Number.isFinite(p.avgBest) ? fmt(p.avgBest) : "&ndash;"}</td>
                <td class="num" data-label="Years">${p.entries.length}</td>
            </tr>`).join("")}</tbody></table>
        <div class="lb-list">
            <div class="lb-head"><button data-key="name">Person</button><button data-key="wins">Wins</button><button data-key="podiums">Podiums</button><button data-key="bestEver">Best</button></div>
            ${rows.map(p => `<details>
                <summary><span><span style="color:${colorOf[p.name]}">&#9679;</span> <strong>${E(p.name)}</strong></span><span>${p.wins}</span><span>${p.podiums}</span><span class="${Number.isFinite(p.bestEver) ? "best" : ""}">${Number.isFinite(p.bestEver) ? fmt(p.bestEver) : "&ndash;"}</span></summary>
                <div class="more"><span>Best cut year: ${p.bestYear ?? "&ndash;"}</span><span>Avg best cut: ${Number.isFinite(p.avgBest) ? fmt(p.avgBest) : "&ndash;"}</span><span>Years: ${p.entries.length}</span><a href="?person=${encodeURIComponent(p.name)}">Profile</a></div>
            </details>`).join("")}
        </div>`
        host.querySelectorAll(`.lb-head [data-key="${sort.key}"]`).forEach(b => b.setAttribute("aria-sort", sort.dir === 1 ? "ascending" : "descending"))
        host.querySelectorAll("[data-key]").forEach(th => {
            const go = () => {
                const key = th.dataset.key
                const c = cols.find(c => c.key === key)
                // first click: best first (most wins, thinnest cut, A-Z)
                sort = sort.key === key ? { key, dir: -sort.dir } : { key, dir: c.asc || c.text ? 1 : -1 }
                draw()
                host.querySelector(`th[data-key="${key}"]`)?.focus()
            }
            th.addEventListener("click", go)
            th.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go() } })
        })
    }
    draw()

    const notes = [
        "Wins and podiums count every year, including 2020 and 2021 where only standings were recorded (2021 lists a single entrant).",
        "Best cut and average best cut only use years with numbers; average best cut is the mean of a person's thinnest cut in each such year (2019 included, best only).",
    ]
    document.getElementById("leaderboard-note").innerHTML = notes.map(E).join("<br>")
}

/* ------------------------------------------------------------------ record progression */

function renderRecords() {
    const host = document.getElementById("records-chart")
    const withCuts = years.filter(y => y.thinnest)
    const vals = withCuts.map(y => y.thinnest.cut)
    const lo = Math.floor((min(vals) - 0.1) * 5) / 5, hi = Math.ceil((max(vals) + 0.1) * 5) / 5
    // running record
    let rec = Infinity
    const progression = years.map(y => {
        const isRecord = y.thinnest && y.thinnest.cut < rec
        if (isRecord) rec = y.thinnest.cut
        return { y, record: Number.isFinite(rec) ? rec : null, isRecord }
    })

    mount(host, w => {
        const small = w < 480
        const h = small ? 260 : 300, m = { l: small ? 40 : 48, r: small ? 12 : 18, t: 22, b: 34 }
        const step = (w - m.l - m.r) / years.length
        const X = i => m.l + step * (i + 0.5)
        const Y = v => m.t + (v - lo) / (hi - lo) * (h - m.t - m.b)
        let s = `<g class="axis">`
        Array.from({ length: Math.round((hi - lo) / 0.2) + 1 }, (_, k) => +(lo + k * 0.2).toFixed(1)).forEach(t => { s += `<line class="gridline" x1="${m.l}" x2="${w - m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="tick" x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${t.toFixed(1)}</text>` })
        s += `<text class="tick" transform="translate(11 ${(m.t + h - m.b) / 2}) rotate(-90)" text-anchor="middle">mm (thinner is higher)</text></g>`
        // record step line
        let path = ""
        progression.forEach((p, i) => {
            if (p.record === null) return
            path += path ? `L${X(i)} ${Y(progression[i - 1].record ?? p.record)}L${X(i)} ${Y(p.record)}` : `M${X(i)} ${Y(p.record)}`
        })
        const last = progression.findLastIndex(p => p.record !== null)
        path += `L${X(years.length - 1)} ${Y(progression[last].record)}`
        s += `<path d="${path}" fill="none" stroke="#d99a2b" stroke-width="3" stroke-linejoin="round" stroke-dasharray="1 0"/>`
        progression.forEach((p, i) => {
            const y = p.y
            s += `<text class="tick" x="${X(i)}" y="${h - 12}" text-anchor="middle">${step < 44 ? "\u2019" + y.year.slice(2) : y.year}</text>`
            if (!y.thinnest) {
                // one label centred on each run of years without cuts
                if (i > 0 && !progression[i - 1].y.thinnest) return
                let j = i
                while (j + 1 < years.length && !progression[j + 1].y.thinnest) j++
                const cx = (X(i) + X(j)) / 2, cy = (m.t + h - m.b) / 2
                s += `<text class="tick" x="${cx}" y="${cy}" text-anchor="middle" font-style="italic">no cuts</text><text class="tick" x="${cx}" y="${cy + 14}" text-anchor="middle" font-style="italic">recorded</text>`
                return
            }
            const c = colorOf[y.thinnest.person]
            const t = `<strong>${y.year}</strong>: thinnest cut ${mm(y.thinnest.cut)} by ${E(y.thinnest.person)}${y.kind === "best" ? "<br>(best cuts only that year)" : ""}${p.isRecord ? "<br>New all-time record" : `<br>Record at the time: ${mm(p.record)}`}`
            s += `<circle class="hit" cx="${X(i)}" cy="${Y(y.thinnest.cut)}" r="${p.isRecord ? 9 : 6.5}" fill="${c}" stroke="${p.isRecord ? "#d99a2b" : "#fff"}" stroke-width="${p.isRecord ? 3 : 2}" ${tip(t)}/>`
            s += `<text x="${X(i)}" y="${Y(y.thinnest.cut) - 14}" text-anchor="middle" font-size="12" font-weight="${p.isRecord ? 700 : 400}">${fmt(y.thinnest.cut)}</text>`
        })
        return svg(w, h, s, "Thinnest cut per year and the all-time record over time")
    })
    const recs = progression.filter(p => p.isRecord)
    document.getElementById("records-note").textContent =
        `The record has been broken ${recs.length - 1} time${recs.length === 2 ? "" : "s"} since it was first set (${recs.map(r => `${mm(r.y.thinnest.cut)} by ${r.y.thinnest.person} in ${r.y.year}`).join(", then ")}). ` +
        `Years without recorded cuts are left blank rather than guessed.`
}

/* ------------------------------------------------------------------ winners timeline */

function renderWinners() {
    const host = document.getElementById("winners-chart")
    mount(host, w => {
        if (w < 560) {
            return `<ol class="vtl">` + years.map(y => {
                const c = colorOf[y.winner]
                const cut = y.data && Number.isFinite(y.data[y.winner].bestCut) ? y.data[y.winner].bestCut : null
                const sub = y.override ? "won by sudden death" : cut !== null ? mm(cut) : "no cuts recorded"
                const others = y.standings.slice(1, 3).map((p, k) => `${ordinal(k + 2)}: ${E(p)}`).join(" &middot; ")
                const kind = y.kind === "best" ? "best cuts only" : y.kind === "standings" ? "standings only" : ""
                return `<li style="--c:${c}"><span class="dot">1</span><div><strong><a href="statistics_year.html?year=${y.year}">${y.year}</a></strong> <span class="who">${E(y.winner)}</span><br><small>${sub}${others ? " &middot; " + others : ""}${kind ? " &middot; <em>" + kind + "</em>" : ""}</small></div></li>`
            }).join("") + `</ol>`
        }
        const colW = 118
        const width = Math.max(w, years.length * colW + 20)
        const step = (width - 20) / years.length
        const h = 200
        const X = i => 10 + step * (i + 0.5)
        let s = `<line x1="${X(0)}" x2="${X(years.length - 1)}" y1="62" y2="62" stroke="#ead8c3" stroke-width="4" stroke-linecap="round"/>`
        years.forEach((y, i) => {
            const c = colorOf[y.winner]
            const places = y.standings.slice(0, 3).map((p, k) => `${k + 1}. ${E(p)}${y.data && Number.isFinite(y.data[p].bestCut) ? ` (${fmt(y.data[p].bestCut)})` : ""}`).join("<br>")
            const t = `<strong>${y.year}</strong><br>${places}${y.note ? `<br><em>${E(y.note)}</em>` : ""}`
            s += `<a href="statistics_year.html?year=${y.year}"><text class="year-text" x="${X(i)}" y="30" text-anchor="middle" font-weight="700" font-size="15" style="fill:var(--red)">${y.year}</text></a>`
            s += `<circle class="hit" cx="${X(i)}" cy="62" r="17" fill="${c}" stroke="#fff" stroke-width="3" ${tip(t)}/><text x="${X(i)}" y="67" text-anchor="middle" fill="#fff" font-size="14" font-weight="700" pointer-events="none" style="fill:#fff">1</text>`
            s += `<text x="${X(i)}" y="100" text-anchor="middle" font-weight="700" font-size="14" style="fill:${c}">${E(y.winner)}</text>`
            const cut = y.data && Number.isFinite(y.data[y.winner].bestCut) ? y.data[y.winner].bestCut : null
            const sub = y.override ? "sudden death" : cut !== null ? mm(cut) : "no cuts recorded"
            s += `<text x="${X(i)}" y="118" text-anchor="middle" font-size="12" class="tick">${sub}</text>`
            if (y.standings[1]) s += `<text x="${X(i)}" y="142" text-anchor="middle" font-size="12" class="tick">2nd: ${E(y.standings[1])}</text>`
            if (y.standings[2]) s += `<text x="${X(i)}" y="158" text-anchor="middle" font-size="12" class="tick">3rd: ${E(y.standings[2])}</text>`
            if (y.kind !== "full") s += `<text x="${X(i)}" y="178" text-anchor="middle" font-size="11" class="tick" font-style="italic">${y.kind === "best" ? "best cuts only" : "standings only"}</text>`
        })
        return svg(width, h, s, "Winner of each year")
    })
    document.getElementById("winners-note").textContent = "Hover or tap a year for the top three; click a year for its box plot. Cut shown is the winner's thinnest; where the winner was decided by a sudden-death round, it says so instead."
}

/* ------------------------------------------------------------------ people cards */

function sparkline(p) {
    const pts = p.withBest
    if (!pts.length) return `<p class="stat-note">No cuts recorded.</p>`
    const w = 220, h = 46, pad = 7
    const ys = years.map(y => y.year)
    const lo = min(pts.map(e => e.best)), hi = max(pts.map(e => e.best))
    const X = y => pad + (w - 2 * pad) * (ys.indexOf(y) + 0.5) / ys.length
    // thinner = higher up
    const Y = v => hi === lo ? h / 2 : pad + (v - lo) / (hi - lo) * (h - 2 * pad)
    const line = pts.map((e, i) => `${i ? "L" : "M"}${X(e.year).toFixed(1)} ${Y(e.best).toFixed(1)}`).join("")
    const dots = pts.map(e => `<circle class="hit" cx="${X(e.year).toFixed(1)}" cy="${Y(e.best).toFixed(1)}" r="4.5" fill="${colorOf[p.name]}" stroke="#fff" stroke-width="1.5" ${tip(`<strong>${e.year}</strong>: best ${mm(e.best)}<br>placed ${ordinal(e.place)} of ${e.size}`)}/>`).join("")
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Best cut per year for ${E(p.name)}">${pts.length > 1 ? `<path d="${line}" fill="none" stroke="${colorOf[p.name]}" stroke-width="2" opacity=".5" vector-effect="non-scaling-stroke"/>` : ""}${dots}</svg>`
}

function renderPeople() {
    const order = people.toSorted((a, b) => b.wins - a.wins || b.podiums - a.podiums || a.name.localeCompare(b.name))
    const chips = document.getElementById("person-chips"), select = document.getElementById("person-select"), host = document.getElementById("people-host")
    chips.innerHTML = order.map(p => `<button class="chip" data-name="${E(p.name)}" style="--c:${colorOf[p.name]}"><i></i>${E(p.name)}</button>`).join("")
    select.innerHTML = order.map(p => `<option value="${E(p.name)}">${E(p.name)}</option>`).join("")

    function show(name) {
        const p = personByName[name]
        const first = p.withBest[0], last = p.withBest.at(-1)
        let trend = "too few years"
        if (p.withBest.length > 1) {
            const d = first.best - last.best
            trend = Math.abs(d) < 0.005 ? "flat" : d > 0
                ? `<span class="trend-up">&#9650; ${fmt(d)} thinner</span>` : `<span class="trend-down">&#9660; ${fmt(-d)} thicker</span>`
        }
        const tile = (label, value) => `<div class="pstat"><b>${value}</b><span>${label}</span></div>`
        host.innerHTML = `<article class="person" style="--c:${colorOf[p.name]}">
            <h3>${E(p.name)} <small>${p.wins} win${p.wins === 1 ? "" : "s"}, ${p.podiums} podium${p.podiums === 1 ? "" : "s"}</small></h3>
            <div class="pstats">
                ${tile("Best cut", Number.isFinite(p.bestEver) ? `${fmt(p.bestEver)} <small>(${p.bestYear})</small>` : "&ndash;")}
                ${tile("Worst cut", Number.isFinite(p.worst) ? fmt(p.worst) : "&ndash;")}
                ${tile("Average cut", Number.isFinite(p.avgCut) ? fmt(p.avgCut) : "&ndash;")}
                ${tile("DQ rate", p.attempts ? `${Math.round(p.failRate * 100)}% <small>(${p.dqs}/${p.attempts})</small>` : "&ndash;")}
                ${tile("Trend (mm)", trend)}
                ${tile("Years", p.entries.length)}
            </div>
            <div class="spark">${sparkline(p)}</div>
            <ul class="year-list">${p.entries.map(e => `<li>${e.year}: <b>${ordinal(e.place)}</b>${Number.isFinite(e.best) ? ` ${fmt(e.best)}` : ""}</li>`).join("")}</ul>
        </article>`
        chips.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.name === name))
        select.value = name
    }
    chips.addEventListener("click", e => { const n = e.target.closest("[data-name]")?.dataset.name; if (n) show(n) })
    select.addEventListener("change", () => show(select.value))

    const requested = new URLSearchParams(location.search).get("person")
    show(personByName[requested] ? requested : order[0].name)
    if (requested && !personByName[requested]) {
        const n = document.createElement("div")
        n.className = "note"
        n.textContent = `No one called "${requested}" has competed yet.`
        document.getElementById("sec-people").prepend(n)
    }
}

/* ------------------------------------------------------------------ cut distribution */

function renderDistribution() {
    const host = document.getElementById("dist")
    const rows = sortedData.allRows.filter(r => r.isNumeric)
    const lo = Math.floor(min(rows.map(r => r.cut)) * 2) / 2
    const hi = Math.floor(max(rows.map(r => r.cut)) * 2) / 2 + 0.5
    const nb = Math.round((hi - lo) / 0.5)
    const bins = Array.from({ length: nb }, (_, i) => ({ from: lo + i * 0.5, by: {} , total: 0 }))
    rows.forEach(r => {
        const b = bins[Math.min(nb - 1, Math.floor((r.cut - lo) / 0.5))]
        b.by[r.person] = (b.by[r.person] ?? 0) + 1
        b.total++
    })
    const top = Math.max(...bins.map(b => b.total))
    const med = median(rows.map(r => r.cut))
    mount(host, w => {
        const h = 280, m = { l: 40, r: 14, t: 18, b: 40 }
        const bw = (w - m.l - m.r) / nb
        const Y = v => h - m.b - v / (top + 1) * (h - m.t - m.b)
        let s = `<g class="axis">`
        niceTicks(0, top, Math.min(top, 5)).forEach(t => { if (Number.isInteger(t)) s += `<line class="gridline" x1="${m.l}" x2="${w - m.r}" y1="${Y(t)}" y2="${Y(t)}"/><text class="tick" x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${t}</text>` })
        s += `<text class="tick" transform="translate(11 ${h / 2}) rotate(-90)" text-anchor="middle">cuts</text></g>`
        bins.forEach((b, i) => {
            let acc = 0
            Object.entries(b.by).sort((a, c) => c[1] - a[1] || a[0].localeCompare(c[0])).forEach(([name, n]) => {
                const y0 = Y(acc), y1 = Y(acc + n)
                const t = `<strong>${E(name)}</strong>: ${n} cut${n === 1 ? "" : "s"} from ${b.from.toFixed(1)} to ${(b.from + 0.5).toFixed(1)} mm<br>${b.total} in this range overall`
                s += `<rect class="hit" x="${m.l + i * bw + 2}" y="${y1}" width="${Math.max(1, bw - 4)}" height="${y0 - y1 - 1}" rx="3" fill="${colorOf[name]}" ${tip(t)}/>`
                acc += n
            })
            if (i % (bw < 34 ? 2 : 1) === 0) s += `<text class="tick" x="${m.l + i * bw}" y="${h - m.b + 16}" text-anchor="middle">${b.from.toFixed(1)}</text>`
        })
        s += `<text class="tick" x="${m.l + nb * bw}" y="${h - m.b + 16}" text-anchor="middle">${hi.toFixed(1)}</text>`
        s += `<text class="tick" x="${(m.l + w - m.r) / 2}" y="${h - 6}" text-anchor="middle">cut thickness (mm)</text>`
        const mx = m.l + (med - lo) / 0.5 * bw
        s += `<line x1="${mx}" x2="${mx}" y1="${m.t - 6}" y2="${h - m.b}" stroke="#3b2a22" stroke-dasharray="4 4" stroke-width="1.5"/><text x="${Math.min(mx + 5, w - 80)}" y="${m.t + 2}" font-size="11">median ${fmt(med)}</text>`
        return svg(w, h, s, "Histogram of all numeric cuts")
    })
    document.getElementById("dist-legend").innerHTML = people.filter(p => rows.some(r => r.person === p.name)).map(p => `<span><i style="background:${colorOf[p.name]}"></i>${E(p.name)}</span>`).join("")
    const dqs = sortedData.allRows.filter(r => r.cut === "DQ").length
    document.getElementById("dist-note").textContent =
        `${rows.length} numeric cuts. ${dqs} disqualified cuts (DQ) are not shown, and unknown ("?") or skipped ("-") rounds are left out. ` +
        `The ${years.filter(y => y.kind === "best").map(y => y.year).join(", ")} cuts are best-only, so they look thinner than a typical round.`
}

/* ------------------------------------------------------------------ head to head */

function renderH2H() {
    const a = document.getElementById("h2h-a"), b = document.getElementById("h2h-b")
    const order = people.toSorted((x, y) => y.wins - x.wins || y.podiums - x.podiums || x.name.localeCompare(y.name))
    const opts = people.map(p => `<option value="${E(p.name)}">${E(p.name)}</option>`).join("")
    a.innerHTML = b.innerHTML = opts
    a.value = order[0].name
    b.value = order[1].name

    const host = document.getElementById("h2h-chart")
    function draw() {
        const A = personByName[a.value], B = personByName[b.value]
        const summary = document.getElementById("h2h-summary"), note = document.getElementById("h2h-note")
        if (A === B) { summary.textContent = "Pick two different people."; host.innerHTML = ""; note.textContent = ""; host.dataset.pair = ""; return }
        const shared = years.filter(y => y.standings.includes(A.name) && y.standings.includes(B.name))
        if (!shared.length) {
            summary.textContent = `${A.name} and ${B.name} have never competed in the same year.`
            host.innerHTML = ""; note.textContent = ""; host.dataset.pair = ""
            return
        }
        const rows = shared.map(y => {
            const pa = y.standings.indexOf(A.name) + 1, pb = y.standings.indexOf(B.name) + 1
            return { y, pa, pb, ca: y.data?.[A.name]?.bestCut, cb: y.data?.[B.name]?.bestCut }
        })
        const aWins = rows.filter(r => r.pa < r.pb).length, bWins = rows.length - aWins
        summary.innerHTML = `<span style="color:${colorOf[A.name]}"><strong>${E(A.name)}</strong></span> finished ahead in <strong>${aWins}</strong> of ${rows.length} shared year${rows.length === 1 ? "" : "s"}; ` +
            `<span style="color:${colorOf[B.name]}"><strong>${E(B.name)}</strong></span> in <strong>${bWins}</strong>.`
        const cutRows = rows.filter(r => Number.isFinite(r.ca) && Number.isFinite(r.cb))
        const aCut = cutRows.filter(r => r.ca < r.cb).length, bCut = cutRows.filter(r => r.cb < r.ca).length
        note.textContent = (cutRows.length
            ? `Looking only at thinnest cuts (${cutRows.length} year${cutRows.length === 1 ? "" : "s"} with numbers for both): ${A.name} was thinner ${aCut}, ${B.name} ${bCut}${cutRows.length - aCut - bCut ? `, tied ${cutRows.length - aCut - bCut}` : ""}. `
            : "No shared year has recorded cuts for both. ") +
            `Placings come from the final standings, so a sudden-death result counts as placed. Years where either person sat out are skipped.`

        const maxPlace = Math.max(...rows.flatMap(r => [r.pa, r.pb]))
        mount(host, w => {
            const h = 80 + maxPlace * 34, m = { l: 62, r: 24, t: 20, b: 34 }
            const step = shared.length > 1 ? (w - m.l - m.r) / (shared.length - 1) : 0
            const X = i => shared.length > 1 ? m.l + step * i : (m.l + w - m.r) / 2
            const Y = p => m.t + (p - 1) / Math.max(1, maxPlace - 1) * (h - m.t - m.b)
            let s = ""
            for (let p = 1; p <= maxPlace; p++) s += `<line class="gridline" x1="${m.l}" x2="${w - m.r}" y1="${Y(p)}" y2="${Y(p)}"/><text class="tick" x="${m.l - 10}" y="${Y(p) + 4}" text-anchor="end">${ordinal(p)}</text>`
            ;[[A, "pa", "ca"], [B, "pb", "cb"]].forEach(([P, pk, ck], k) => {
                const c = colorOf[P.name]
                if (rows.length > 1) s += `<path d="${rows.map((r, i) => `${i ? "L" : "M"}${X(i)} ${Y(r[pk]) + (k ? 3 : -3)}`).join("")}" fill="none" stroke="${c}" stroke-width="3" opacity=".45"/>`
                rows.forEach((r, i) => {
                    const t = `<strong>${r.y.year}</strong><br>${E(P.name)}: ${ordinal(r[pk])} of ${r.y.standings.length}${Number.isFinite(r[ck]) ? `<br>best cut ${mm(r[ck])}` : `<br>no cut recorded`}`
                    s += `<circle class="hit" cx="${X(i)}" cy="${Y(r[pk]) + (k ? 3 : -3)}" r="8" fill="${c}" stroke="#fff" stroke-width="2" ${tip(t)}/>`
                })
            })
            rows.forEach((r, i) => { s += `<text class="tick" x="${X(i)}" y="${h - 10}" text-anchor="middle">${r.y.year}</text>` })
            return svg(w, h, s, `Placings of ${A.name} and ${B.name} in the years both competed`)
        })
    }
    const redraw = () => { host.dataset.pair = ""; host.innerHTML = ""; draw() }
    a.addEventListener("change", redraw)
    b.addEventListener("change", redraw)
    draw()
}

/* ------------------------------------------------------------------ go */

const TAB_IDS = ["leaderboard", "records", "winners", "people", "cuts", "h2h"]
function setupTabs() {
    const tabs = document.getElementById("tabs")
    const fromHash = () => {
        const h = location.hash.slice(1).replace(/^sec-/, "").replace(/^dist$/, "cuts")
        if (TAB_IDS.includes(h)) return h
        return new URLSearchParams(location.search).get("person") ? "people" : "leaderboard"
    }
    const show = id => {
        TAB_IDS.forEach(t => document.getElementById("sec-" + t).hidden = t !== id)
        tabs.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-selected", c.dataset.tab === id))
    }
    tabs.addEventListener("click", e => {
        const id = e.target.closest("[data-tab]")?.dataset.tab
        if (!id) return
        show(id)
        history.replaceState(null, "", "#" + id)
    })
    window.addEventListener("hashchange", () => show(fromHash()))
    show(fromHash())
}

renderHeader()
setupTabs()
renderLeaderboard()
renderRecords()
renderWinners()
renderPeople()
renderDistribution()
renderH2H()
