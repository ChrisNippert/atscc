/*
 * Holds the data for all preevious years of competition.
 * Also preprocesses data a little.
 */

const allData = {
    "2019": {
        "data": {
            "Abdul 'Pump Flex'": {
                "cuts": [
                    2.18
                ]
            },
            "Brian": {
                "cuts": [
                    2.22
                ]
            },
            "Rachel": {
                "cuts": [
                    2.39
                ]
            },
            "Chris": {
                "cuts": [
                    2.74
                ]
            },
            "Katy": {
                "cuts": [
                    3.18
                ]
            }
        },
        "note": "Only the best numeric cut was recorded for each participant."
    },
    "2020": {
        "standings": [
            "Brian",
            "Luigi",
            "Mom",
            "Chris",
            "Bobby Z",
            "Rachel",
            "Katy"
        ],
        "note": "No numeric cut data was recorded."
    },
    "2021": {
        "standings": [
            "Rachel"
        ],
        "note": "No other participants or numeric cut data was recorded."
    },
    "2022": {
        "data": {
            "Brian": {
                "cuts": [
                    2.70,
                    3.18,
                    3.40
                ]
            },
            "Rachel": {
                "cuts": [
                    5.06,
                    3.34,
                    3.30
                ]
            },
            "Katy": {
                "cuts": [
                    4.37,
                    3.40,
                    "DQ"
                ]
            },
            "Chris": {
                "cuts": [
                    3.89,
                    3.45,
                    3.92
                ]
            },
            "Bobby Z": {
                "cuts": [
                    4.82,
                    "DQ",
                    "DQ"
                ]
            },
            "Mom": {
                "cuts": [
                    "DQ",
                    "DQ",
                    "DQ"
                ]
            }
        }
    },
    "2023": {
        "data": {
            "Brian": {
                "cuts": [
                    "DQ",
                    2.24,
                    "?"
                ]
            },
            "Rachel": {
                "cuts": [
                    2.61,
                    "DQ",
                    "DQ"
                ]
            },
            "Chris": {
                "cuts": [
                    3.14,
                    4.72,
                    4.11
                ]
            },
            "Mom": {
                "cuts": [
                    "DQ",
                    4.52,
                    3.23
                ]
            },
            "Pat": {
                "cuts": [
                    4.1,
                    "DQ",
                    6.41
                ]
            },
            "Katy": {
                "cuts": [
                    4.96,
                    5.1,
                    5.38
                ]
            },
            "Bobby Z": {
                "cuts": [
                    "DQ",
                    9.1,
                    "DQ"
                ]
            }
        }
    },
    "2024": {
        "standings": [
            "Chris",
            "Brian",
            "Rachel",
            "Mom",
            "Bobby Z"
        ],
        "data": {
            "Brian": {
                "cuts": [
                    2.35,
                    "DQ",
                    "DQ",
                    3.3
                ]
            },
            "Mom": {
                "cuts": [
                    3.49,
                    2.93,
                    3.09,
                    "-"
                ]
            },
            "Bobby Z": {
                "cuts": [
                    5.42,
                    5.01,
                    4.58,
                    "-"
                ]
            },
            "Rachel": {
                "cuts": [
                    2.87,
                    3.63,
                    3.78,
                    "-"
                ]
            },
            "Chris": {
                "cuts": [
                    "DQ",
                    2.52,
                    2.97,
                    3.2
                ]
            }
        },
        "note": "Round 4 was a 'sudden death' round due to disputed scores between Chris and Brian, where only their scores for round 4 determined the winner."
    },
    "2025": {
        "data": {
            "Bobby Z": {
                "cuts": [
                    "DQ",
                    "DQ",
                    7.87
                ]
            },
            "Mom": {
                "cuts": [
                    2.49,
                    "DQ",
                    "DQ"
                ]
            },
            "Brian": {
                "cuts": [
                    2.11,
                    "DQ",
                    2.01
                ]
            },
            "Rachel": {
                "cuts": [
                    "DQ",
                    2.64,
                    "DQ"
                ]
            },
            "Katy": {
                "cuts": [
                    2.41,
                    "DQ",
                    2.18
                ]
            },
            "Pat": {
                "cuts": [
                    5.8,
                    3.14,
                    3.72
                ]
            },
            "Chris": {
                "cuts": [
                    2.16,
                    2.71,
                    "DQ"
                ]
            },
            "Kate": {
                "cuts": [
                    4.12,
                    3.61,
                    2.81
                ]
            }
        }
    },
    "2026": {
        "data": {
            "Brian": { "cuts": ["DQ", "DQ", 6.02] },
            "Rachel": { "cuts": [3.76, "DQ", "DQ"] },
            "Chris": { "cuts": [2.96, 4.63, "DQ"] },
            "Kate": { "cuts": [5.29, 4.01, 2.47] },
            "Katy": { "cuts": ["DQ", 4.78, 4.4] },
            "Pat": { "cuts": [5.68, 5.70, "DQ"] },
            "Courtney": { "cuts": [6.32, 3.73, 5.54] },
            "Mom": { "cuts": [2.86, "DQ", 3.47] },
            "Dad": { "cuts": [6.39, 10.76, 8.09] }
        }
    }
}


// Some basic statistics functions
const mean = xs => xs.reduce((a,b) => a + b, 0) / (xs.length || 1);
const median = xs => xs.length === 0 ? NaN : xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)];
const min  = xs => xs.reduce((a,b) => Math.min(a,b), Infinity);
const max  = xs => xs.reduce((a,b) => Math.max(a,b), -Infinity);

/*
 * Do some data preprocessing.
 */

const sortedData = structuredClone(allData)

// Save off years
sortedData.years = Object.keys(allData)

// Save off participants for each year (alphabetically sorted)
sortedData.years.forEach(year => {
    sortedData[year].participants = (sortedData[year].standings ?? Object.keys(sortedData[year].data)).toSorted()
})

// Save off unique set of participants (alphabetically sorted)
sortedData.participants = [... new Set(sortedData.years.flatMap(year => sortedData[year].participants))].sort()

// Do preprocessing for each year with cuts data
sortedData.years.forEach(year => {
    if (sortedData[year].data) {
        // For each person...
        sortedData[year].participants.forEach(person => {
            // Filter cuts to just numeric values
            sortedData[year].data[person].cutsNumeric = sortedData[year].data[person].cuts.filter(x => typeof x === "number") // js moment :)
            // Save off best numeric cut value
            sortedData[year].data[person].bestCut = sortedData[year].data[person].cutsNumeric.toSorted((a, b) => a - b)[0] ?? NaN // Handle if someone never gets on the board? not worrying about this for now
        })
        // Get standings for each year, unless there is an override (see 2024)
        if (!sortedData[year].standings)
            sortedData[year].standings = sortedData[year].participants.toSorted((a, b) => (sortedData[year].data[a].bestCut || Infinity) - (sortedData[year].data[b].bestCut || Infinity)) // people with no numeric cut (NaN) go last
    }
})

// Build a flat list of all rows of data for easier processing
sortedData.allRows = sortedData.years
    .filter(year => sortedData[year].data)
    .flatMap(year => sortedData[year].participants.map(person => ({year: year, person: person})))
    .flatMap(obj => sortedData[obj.year].data[obj.person].cuts.map((c, n) => ({... obj, round: n + 1, cut: c, isNumeric: typeof c === "number"})))
    .sort((a, b) => (a.isNumeric ? a.cut : 100) - (b.isNumeric ? b.cut : 100))
