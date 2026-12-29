/** Regras para transformar os nomes da FIPE em marca e modelo como as pessoas conhecem. */

const makeNames = {
  "GM - Chevrolet": "Chevrolet",
  "VW - VolksWagen": "Volkswagen",
  "Kia Motors": "Kia",
  "Caoa Chery/Chery": "Caoa Chery",
  SSANGYONG: "SsangYong",
  "GREAT WALL": "Great Wall",
  LAMBORGHINI: "Lamborghini",
  LIFAN: "Lifan",
  CHANA: "Chana",
  CHANGAN: "Changan",
  EFFA: "Effa",
  FOTON: "Foton",
  GEELY: "Geely",
  HAFEI: "Hafei",
  JINBEI: "Jinbei",
  LOBINI: "Lobini",
  RELY: "Rely",
  SHINERAY: "Shineray",
  SERES: "Seres",
  FEVER: "Fever",
  NETA: "Neta",
  ZEEKR: "Zeekr",
  ARROW: "Arrow",
  "ASTON MARTIN": "Aston Martin",
  "HITECH ELECTRIC": "Hitech Electric",
  Mclaren: "McLaren",
  smart: "Smart",
}

export const cleanMake = (name) => makeNames[name] ?? name

/** [marca, regra sobre o nome da versao, nome do modelo]. A primeira que casar vale. */
const special = [
  ["Fiat", /^Palio (Week|Weekend)/i, "Palio Weekend"],
  ["Fiat", /^Grand Siena/i, "Grand Siena"],
  ["Fiat", /^Strada/i, "Strada"],
  ["Fiat", /^Ducato/i, "Ducato"],
  ["Fiat", /^500e/i, "500e"],
  ["Fiat", /^Fiorino/i, "Fiorino"],
  ["Chevrolet", /^Onix (Sed|Sd)/i, "Onix Plus"],
  ["Chevrolet", /^Joy Plus/i, "Joy Plus"],
  ["Chevrolet", /^(S10|SS10|Blazer).*Blazer/i, "Blazer"],
  ["Chevrolet", /^Blazer EV/i, "Blazer EV"],
  ["Chevrolet", /^SS10/i, "S10"],
  ["Chevrolet", /^Captiva EV/i, "Captiva EV"],
  ["Chevrolet", /^Equinox EV/i, "Equinox EV"],
  ["Chevrolet", /^Spark EUV/i, "Spark EUV"],
  ["Chevrolet", /^Bolt EUV/i, "Bolt EUV"],
  ["Volkswagen", /^Grand Saveiro/i, "Saveiro"],
  ["Volkswagen", /^New Beetle/i, "New Beetle"],
  ["Volkswagen", /^Tiguan Allspac/i, "Tiguan Allspace"],
  ["Mitsubishi", /^ASX/i, "ASX"],
  ["Mitsubishi", /^Outlander (Sport|Sp\.)/i, "Outlander Sport"],
  ["Mitsubishi", /^Eclipse Cross/i, "Eclipse Cross"],
  ["Mitsubishi", /^L200 (Tri|T\. ?OUT)/i, "L200 Triton"],
  ["Mitsubishi", /^Pajero (Sport|TR4|iO|Full|Dakar)/i, (m) => `Pajero ${{ sport: "Sport", tr4: "TR4", io: "iO", full: "Full", dakar: "Dakar" }[m[1].toLowerCase()]}`],
  ["Mitsubishi", /^Space Wagon/i, "Space Wagon"],
  ["Mitsubishi", /^3000/i, "3000 GT"],
  ["Toyota", /^Corolla Cross/i, "Corolla Cross"],
  ["Toyota", /^Corolla Fielder|^Fielder/i, "Fielder"],
  ["Toyota", /^GR Corolla|^Corolla GR(?! ?-?S)/i, "GR Corolla"],
  ["Toyota", /^Hilux SW4|^SW4/i, "SW4"],
  ["Toyota", /^Yaris Cross/i, "Yaris Cross"],
  ["Toyota", /^GR Yaris|^Yaris GR/i, "GR Yaris"],
  ["Toyota", /^Land Cruiser/i, "Land Cruiser"],
  ["Toyota", /^Band/i, "Bandeirante"],
  ["Honda", /^Civic .*Type-?R|^Type-?R/i, "Civic Type R"],
  ["Renault", /^Duster Oroch|^Oroch/i, "Oroch"],
  ["Renault", /^Sandero Step/i, "Sandero Stepway"],
  ["Renault", /^Grand Sc|^Sc[eé]nic Grand/i, "Grand Scénic"],
  ["Renault", /^(19|21) /i, (m) => m[1]],
  ["Hyundai", /^(Grand Santa|Santa Fe)/i, (m) => (/^grand/i.test(m[1]) ? "Grand Santa Fe" : "Santa Fe")],
  ["Hyundai", /^H1 /i, "H1 Starex"],
  ["Hyundai", /^Ioniq 5/i, "Ioniq 5"],
  ["Jeep", /^Grand Cherokee/i, "Grand Cherokee"],
  ["Ford", /^Ka\+|^Ka .*Sedan/i, "Ka Sedan"],
  ["Ford", /^Fiesta.*Sed/i, "Fiesta Sedan"],
  ["Ford", /^Focus Fastback/i, "Focus Fastback"],
  ["Ford", /^Focus.*Sed/i, "Focus Sedan"],
  ["Ford", /^Mustang Mach-?E/i, "Mustang Mach-E"],
  ["Ford", /^Bronco Sport/i, "Bronco Sport"],
  ["Ford", /^Club Wagon/i, "Club Wagon"],
  ["Ford", /^Crown Victoria/i, "Crown Victoria"],
  ["Ford", /^Del Rey/i, "Del Rey"],
  ["Ford", /^Corcel/i, "Corcel II"],
  ["Nissan", /^Livina Grand|^Grand Livina/i, "Grand Livina"],
  ["Nissan", /^Livina X-Gear/i, "Livina X-Gear"],
  ["Citroën", /^C3 Picasso/i, "C3 Picasso"],
  ["Citroën", /^C4 (Lounge|Cactus|Pallas|Picasso)/i, (m) => `C4 ${title(m[1])}`],
  ["Citroën", /^Grand C4/i, "Grand C4 Picasso"],
  ["Citroën", /^Xsara Picasso/i, "Xsara Picasso"],
  ["Kia", /^Grand Carnival/i, "Carnival"],
  ["Kia", /^Bongo/i, "Bongo"],
  ["BYD", /^(Dolphin Mini|Dolphin Plus|Song Plus|Song Pro|Yuan Plus|Yuan Pro|Atto \d|Sealion \d)/i, (m) => title(m[1])],
  ["GWM", /^(Haval H\d|Ora 0\d|Tank \d+|Wey 07|Poer P30)/i, (m) => m[1]],
  ["Caoa Chery", /^(Tiggo \w+|Arrizo \w+)/i, (m) => title(m[1])],
  ["RAM", /^Classic/i, "Classic"],
  ["Audi", /^(RS|E-tron) ?(Q\d)/i, (m) => `${m[1].toUpperCase().replace("E-TRON", "e-tron")} ${m[2]}`],
  ["Audi", /^E-tron/i, "e-tron"],
  ["Audi", /^Q(\d) E-tron/i, (m) => `Q${m[1]} e-tron`],
  ["Land Rover", /^(Defender|Def\.|Defe\.)/i, "Defender"],
  ["Land Rover", /^(Discovery Sport|Discovery Sp\.|Discov\. ?Sp\.|Disc\. ?Sp\.)/i, "Discovery Sport"],
  ["Land Rover", /^(Discovery|Discov\.|Disc\.)/i, "Discovery"],
  ["Land Rover", /^Freelander/i, "Freelander"],
  ["Land Rover", /^Range ?\.?R(over|\.)? ?\.?(EVO|Evoque)|^Range.*EVO/i, "Range Rover Evoque"],
  ["Land Rover", /^Range.*Vel/i, "Range Rover Velar"],
  ["Land Rover", /^Range.*(Sport|SP\.)/i, "Range Rover Sport"],
  ["Land Rover", /^(New )?Range/i, "Range Rover"],
  ["Volvo", /^XC ?-?(\d0)/i, (m) => `XC${m[1]}`],
  ["Mercedes-Benz", /^Classe (\w)/i, (m) => `Classe ${m[1].toUpperCase()}`],
  ["Mercedes-Benz", /^GT /i, "AMG GT"],
  ["Mercedes-Benz", /^Sprint?/i, "Sprinter"],
  ["Suzuki", /^Grand Vitara/i, "Grand Vitara"],
  ["Suzuki", /^Super Carry/i, "Super Carry"],
  ["Suzuki", /^Wagon R/i, "Wagon R"],
  ["Chrysler", /^PT Cruiser/i, "PT Cruiser"],
  ["Chrysler", /^Grand Caravan/i, "Grand Caravan"],
  ["Chrysler", /^Town/i, "Town & Country"],
  ["Daihatsu", /^Gran Move/i, "Gran Move"],
  ["Daewoo", /^Super Salon/i, "Super Salon"],
  ["Porsche", /^Cayene/i, "Cayenne"],
  ["Volvo", /^ES 90/i, "ES90"],
  // "320iA" e "318i/iA" sao o mesmo carro com cambio automatico.
  ["BMW", /^(\d{3})([A-Za-z]*?)i?A?(\/|\s|$)/, (m) => m[1] + m[2] + (m[2].includes("i") || !/^\d{3}[a-z]*?i/i.test(m[0]) ? "" : "i")],
  ["BMW", /^M (\d)/i, (m) => `M${m[1]}`],
  ["BMW", /^iX ?(\d)/i, (m) => `iX${m[1]}`],
]

/** Nomes que a propria marca escreve em maiusculas ou de um jeito proprio. */
const styled = new Map(
  [
    "ASX", "HR-V", "CR-V", "WR-V", "ZR-V", "HB20", "HB20S", "HB20X", "RAV4", "SW4", "S10", "D-10", "D-20", "C-10",
    "C-20", "A-10", "A-20", "up!", "ID.4", "GT-R", "TT", "TTS", "TTRS", "CLA", "bZ4X", "ix35", "i30", "i30cw", "i3",
    "i4", "i5", "i7", "i8", "iX", "XTerra", "X-Trail", "T-Cross", "EcoSport", "CrossFox", "SpaceFox", "SpaceCross",
    "iCar", "eT3", "e-2008", "e-208", "Eos", "QQ", "S-18", "HR", "EV5", "EV9", "MR-2", "JAC", "Joy", "Rio", "Tan",
  ].map((name) => [name.toLowerCase(), name])
)

function title(text) {
  return text.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
}

function styleName(name) {
  const known = styled.get(name.toLowerCase())
  if (known) return known
  // Siglas e codigos ("C3", "2008", "GLA-200") ficam como estao; palavras inteiras em maiusculas, nao.
  return /^\p{Lu}{4,}$/u.test(name) ? title(name) : name
}

export function groupVersion(make, version) {
  for (const [ruleMake, pattern, name] of special) {
    if (ruleMake !== make) continue
    const match = version.match(pattern)
    if (match) return typeof name === "string" ? name : name(match)
  }
  const first = version.split(" ")[0].replace(/[/,]+$/, "")
  return styleName(first)
}
