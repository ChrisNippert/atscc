/*
 * Generates the result tables for each year (index.html and archives.html).
 */

function createTable(tablesDiv, year, withYearLink = true) {
    const yearData = sortedData[year]
    const hasCuts = !!yearData.data
    const people = yearData.standings
    const link = person => `<a href="statistics.html?person=${encodeURIComponent(person)}">${escapeHtml(person)}</a>`

    let head = `<th scope="col">Place</th><th scope="col">Person</th>`
    let rows
    if (!hasCuts) {
        rows = people.map((person, i) => `<tr><th scope="row">${i + 1}</th><td>${link(person)}</td></tr>`)
    } else {
        const rounds = Math.max(...people.map(p => yearData.data[p].cuts.length))
        head += Array.from({ length: rounds }, (_, n) => `<th scope="col" class="num">R<span class="long">ound </span>${n + 1}</th>`).join("")
        rows = people.map((person, i) => {
            const d = yearData.data[person]
            const cells = d.cuts.map(cut => {
                if (typeof cut !== "number") return `<td class="num dq">${escapeHtml(cut)}</td>`
                return `<td class="num${cut === d.bestCut ? " best" : ""}">${cut}</td>`
            }).join("")
            return `<tr><th scope="row">${i + 1}</th><td>${link(person)}</td>${cells}</tr>`
        })
    }

    const section = document.createElement("section")
    section.className = "card year-block"
    section.innerHTML = `
        <h2>${year} Results${withYearLink ? ` <a class="year-link" href="statistics_year.html?year=${year}">Year stats</a>` : ""}</h2>
        <div class="table-scroll">
            <table class="data">
                ${yearData.note ? `<caption>${escapeHtml(yearData.note)}</caption>` : ""}
                <thead><tr>${head}</tr></thead>
                <tbody>${rows.join("")}</tbody>
            </table>
        </div>`
    tablesDiv.appendChild(section)
}
