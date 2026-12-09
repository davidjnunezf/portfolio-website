// Place cards and the guided tour for explore mode.
// Every fact below was checked against Wikipedia, the Canadian Encyclopedia, Historic Places or the City of Toronto
// (December 2026); First Canadian Place, TD Centre, Royal Bank Plaza, the TORONTO sign, the ferry terminal and the
// island airport against Wikipedia, CTBUH, toronto.ca and PortsToronto. Where a fact couldn't be confirmed the field is left out rather than guessed.
// facts: [label, value] rows shown on the card; line: one sentence; tour: a shorter caption for the guided tour.

export const PLACE_INFO = {
  ferry: {
    title: "Jack Layton Ferry Terminal",
    kind: "Ferry terminal",
    facts: [["Opened", "1972"], ["Renamed", "2013, for Jack Layton"]],
    line: "Three ferry routes run from here to Centre Island, Ward's Island and Hanlan's Point, carrying about 1.4 million people a year.",
  },
  airport: {
    title: "Billy Bishop Toronto City Airport",
    kind: "Airport",
    facts: [["Opened", "1939"], ["Named", "2009, for flying ace Billy Bishop"]],
    line: "For 76 years the only way there was a ferry. A pedestrian tunnel under the harbour opened in 2015.",
  },
  fcp: {
    title: "First Canadian Place",
    kind: "Office tower",
    facts: [["Height", "298 m"], ["Floors", "72"], ["Completed", "1975"], ["Architects", "Bregman + Hamann with Edward Durell Stone"]],
    line: "When it opened in 1975 it was the tallest building in the world outside New York and Chicago.",
  },
  td: {
    title: "TD Centre",
    kind: "Office complex",
    facts: [["Tallest", "TD Bank Tower, 223 m"], ["First tower", "1967"], ["Architects", "Ludwig Mies van der Rohe with John B. Parkin Associates and Bregman + Hamann"]],
    line: "Mies van der Rohe's last major commission. The TD Bank Tower was Canada's tallest building when it opened.",
  },
  rbp: {
    title: "Royal Bank Plaza",
    kind: "Office towers",
    facts: [["Height", "180 m (south tower)"], ["Completed", "1976 and 1979"], ["Architects", "WZMH Architects"]],
    line: "Its roughly 14,000 windows are coloured with 2,500 ounces of real gold.",
  },
  sign: {
    title: "TORONTO sign",
    kind: "Landmark",
    facts: [["Letters", "3 m tall"], ["Length", "22 m"], ["First installed", "2015"]],
    line: "Put up for a few weeks for the 2015 Pan Am Games, it was so popular the city kept it. The maple leaf joined in 2017 and the medicine wheel in 2018.",
  },
  cn: {
    title: "CN Tower",
    kind: "Communications tower",
    facts: [["Height", "553.3 m"], ["Completed", "1976"], ["Architects", "John Andrews with WZMH Architects"]],
    line: "It was the world's tallest free-standing structure from 1975 until Dubai's Burj Khalifa passed it in 2007.",
    tour: "553 metres of concrete, and the world's tallest free-standing structure for over 30 years.",
  },
  financial: {
    title: "Financial District",
    kind: "District",
    facts: [["Tallest", "First Canadian Place, 298 m"]],
    line: "Its towers are linked underground by PATH, 30 km of walkways that Guinness named the world's largest underground shopping complex.",
  },
  scotia: {
    title: "Scotia Plaza",
    kind: "Office tower",
    facts: [["Height", "275 m"], ["Floors", "68"], ["Completed", "1988"], ["Architects", "WZMH Architects"]],
    line: "Its walls are red Napoleon granite, quarried in Sweden and cut and polished in Italy.",
    tour: "Scotia Plaza: 275 metres of red granite, quarried in Sweden and polished in Italy.",
  },
  union: {
    title: "Union Station",
    kind: "Railway station",
    facts: [["Opened", "1927"], ["Architects", "Ross and Macdonald, with Hugh Jones and John M. Lyle"]],
    line: "Canada's busiest transportation facility. Its Great Hall runs 76 m under a vaulted ceiling of Guastavino tile.",
    tour: "Union Station, opened in 1927 and now Canada's busiest transportation facility.",
  },
  arena: {
    title: "Scotiabank Arena",
    kind: "Arena",
    facts: [["Opened", "1999"], ["Architects", "Brisbin Brook Beynon with HOK Sport"]],
    line: "Home of the Maple Leafs and the Raptors, it kept the Art Deco limestone walls of the old Toronto Postal Delivery Building.",
  },
  dome: {
    title: "Rogers Centre",
    kind: "Stadium",
    facts: [["Opened", "1989"], ["Architect", "Rod Robbie, with engineer Michael Allen"]],
    line: "It opened as SkyDome, the first stadium with a fully retractable motorized roof.",
    tour: "Rogers Centre opened in 1989 as SkyDome, the first stadium with a fully retractable motorized roof.",
  },
  entertainment: {
    title: "Entertainment District",
    kind: "District",
    facts: [],
    line: "Theatre row on King Street West, home to the Royal Alexandra of 1907, the oldest continuously operating legitimate theatre in North America.",
  },
  roythomson: {
    title: "Roy Thomson Hall",
    kind: "Concert hall",
    facts: [["Opened", "1982"], ["Architects", "Arthur Erickson with Mathers and Haldenby"], ["Seats", "2,630"]],
    line: "Home of the Toronto Symphony Orchestra, wrapped in a sloping, curving shell of glass.",
    tour: "Roy Thomson Hall, Arthur Erickson's glass drum and home of the Toronto Symphony Orchestra.",
  },
  ripleys: {
    title: "Ripley's Aquarium of Canada",
    kind: "Aquarium",
    facts: [["Opened", "2013"], ["Water", "5.7 million litres"]],
    line: "A moving walkway carries you through an underwater tunnel in the Dangerous Lagoon.",
  },
  royalyork: {
    title: "Fairmont Royal York",
    kind: "Hotel",
    facts: [["Height", "124 m"], ["Opened", "1929"], ["Architects", "Ross and Macdonald, with Sproatt and Rolph"]],
    line: "When it opened it was briefly the tallest building in the British Empire.",
  },
  hall: {
    title: "Toronto City Hall",
    kind: "City hall",
    facts: [["Height", "99.7 m (east tower)"], ["Opened", "1965"], ["Architect", "Viljo Revell"]],
    line: "Viljo Revell's two curved towers won an international competition that drew 540 entries from 42 countries.",
    tour: "City Hall: Viljo Revell's curved towers beat 540 entries from 42 countries.",
  },
  oldhall: {
    title: "Old City Hall",
    kind: "Former city hall",
    facts: [["Clock tower", "103.6 m"], ["Opened", "1899"], ["Architect", "E. J. Lennox"]],
    line: "Refused a plaque by council, Lennox had the masons carve “EJ LENNOX ARCHITECT” under the eaves instead.",
  },
  yonge: {
    title: "Sankofa Square",
    kind: "Public square at Yonge and Dundas",
    facts: [["Opened", "2002"], ["Architects", "Brown + Storey Architects"]],
    line: "Called Yonge–Dundas Square until City Council renamed it in December 2023, it sits beside the city's first pedestrian scramble.",
    tour: "Sankofa Square, called Yonge–Dundas Square until 2023, beside the city's first pedestrian scramble.",
  },
  flatiron: {
    title: "Gooderham Building",
    kind: "The Flatiron",
    facts: [["Height", "5 storeys"], ["Completed", "1892"], ["Architect", "David Roberts Jr."]],
    line: "Built as offices for the Gooderham family about ten years before New York's Flatiron. The trompe-l'œil mural on its back is by Derek Besant.",
    tour: "The Gooderham Building, Toronto's flatiron of 1892, about ten years older than New York's.",
  },
  market: {
    title: "St. Lawrence Market",
    kind: "Market",
    facts: [],
    line: "The South Market building was Toronto's city hall from 1845 to 1899, and National Geographic named the market the world's best food market in 2012.",
  },
  harbour: {
    title: "Harbourfront",
    kind: "Waterfront",
    facts: [],
    line: "Harbourfront Centre's 10-acre site on York and John Quays hosts more than 4,000 events a year.",
  },
  islands: {
    title: "Toronto Islands",
    kind: "Islands",
    facts: [["Islands", "15"]],
    line: "They were a sandbar peninsula until a storm in 1858 cut a 150 m wide channel and separated them from the mainland.",
  },
};

// The guided tour: about eight stops in one loop around downtown.
export const TOUR = ["cn", "dome", "roythomson", "hall", "yonge", "scotia", "flatiron", "union"];
