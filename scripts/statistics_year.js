/*
 * Displays the statistics for a given year on the statistics_year.html page (?year=YYYY).
 * Box plots by Kmek; restyled to the shared site theme.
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
        pageDiv.innerHTML += `<div class="note">No numeric cuts were recorded for ${year}, so there is no box plot.</div>`
        return
    }
    // Plot box plot of all points
    pageDiv.innerHTML += `<section class="card"><div id="plot"></div></section>`
    if (typeof Plotly === "undefined") {
        document.getElementById("plot").innerHTML = `<p class="stat-note">The box plot could not be loaded (it needs the Plotly script, which is fetched online).</p>`
        return
    }
    var traceAll = {
        x: yearDataValid.map(o => o.cut),
        type: 'box',
        name: 'All',
        boxpoints: 'all',
        marker: { color: '#5f6f68' },
    };
    // toReversed: don't reverse the shared standings in place
    var traceParticipants = sortedData[year].standings.toReversed().map(person => ({
        x: yearDataValid.filter(o => o.person === person).map(o => o.cut),
        type: 'box',
        name: person,
        boxpoints: 'all',
        marker: { color: colorOf[person] },
    }));
    var data = [... traceParticipants, traceAll];
    var layout = {
        title: {
            text: `Cut Widths for ${year}`,
            font: { size: 16 },
        },
        xaxis: {
            title: {
                text: 'Cut Width (mm)',
            },
            fixedrange: true,
            gridcolor: '#d5e0e6',
        },
        yaxis: {
            fixedrange: true,
            automargin: true,
        },
        height: 110 + 38 * data.length,
        margin: { l: 10, r: 14, t: 40, b: 46 },
        showlegend: false,
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif', color: '#22302a' },
    };
    Plotly.newPlot('plot', data, layout, {
        responsive: true,
        displayModeBar: false,
        scrollZoom: false
    });
}

showYear(requestedYear)
