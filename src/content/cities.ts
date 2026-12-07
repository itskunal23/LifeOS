// Real-world cities for hometown search: national capitals plus large and well-known cities on
// every continent. It isn't exhaustive on purpose. Any place not listed can be typed in as
// a custom hometown. The client loads this module only when the hometown search opens.
// Format: [city, ISO 3166-1 alpha-2, optional other names people search by].

export type CityEntry = readonly [city: string, countryCode: string, aliases?: readonly string[]];

export const CITIES: readonly CityEntry[] = [
  // South Asia
  ["Mumbai", "IN", ["Bombay"]], ["Delhi", "IN", ["New Delhi"]], ["Bengaluru", "IN", ["Bangalore"]], ["Hyderabad", "IN"], ["Chennai", "IN", ["Madras"]],
  ["Kolkata", "IN", ["Calcutta"]], ["Pune", "IN"], ["Ahmedabad", "IN"], ["Jaipur", "IN"], ["Lucknow", "IN"], ["Kochi", "IN", ["Cochin"]],
  ["Chandigarh", "IN"], ["Surat", "IN"], ["Indore", "IN"], ["Bhopal", "IN"], ["Patna", "IN"], ["Guwahati", "IN"], ["Thiruvananthapuram", "IN", ["Trivandrum"]],
  ["Coimbatore", "IN"], ["Nagpur", "IN"], ["Goa", "IN", ["Panaji"]], ["Amritsar", "IN"], ["Varanasi", "IN"], ["Visakhapatnam", "IN", ["Vizag"]],
  ["Karachi", "PK"], ["Lahore", "PK"], ["Islamabad", "PK"], ["Rawalpindi", "PK"], ["Faisalabad", "PK"], ["Peshawar", "PK"],
  ["Dhaka", "BD"], ["Chittagong", "BD", ["Chattogram"]], ["Sylhet", "BD"], ["Colombo", "LK"], ["Kandy", "LK"], ["Kathmandu", "NP"], ["Pokhara", "NP"],
  ["Thimphu", "BT"], ["Malé", "MV", ["Male"]], ["Kabul", "AF"], ["Herat", "AF"],
  // East Asia
  ["Beijing", "CN", ["Peking"]], ["Shanghai", "CN"], ["Guangzhou", "CN", ["Canton"]], ["Shenzhen", "CN"], ["Chengdu", "CN"], ["Chongqing", "CN"],
  ["Wuhan", "CN"], ["Hangzhou", "CN"], ["Xi'an", "CN"], ["Nanjing", "CN"], ["Tianjin", "CN"], ["Suzhou", "CN"], ["Harbin", "CN"], ["Kunming", "CN"],
  ["Hong Kong", "HK"], ["Macao", "MO", ["Macau"]], ["Taipei", "TW"], ["Kaohsiung", "TW"], ["Taichung", "TW"],
  ["Tokyo", "JP"], ["Osaka", "JP"], ["Kyoto", "JP"], ["Yokohama", "JP"], ["Nagoya", "JP"], ["Sapporo", "JP"], ["Fukuoka", "JP"], ["Kobe", "JP"], ["Hiroshima", "JP"],
  ["Seoul", "KR"], ["Busan", "KR", ["Pusan"]], ["Incheon", "KR"], ["Daegu", "KR"], ["Gwangju", "KR"], ["Pyongyang", "KP"], ["Ulaanbaatar", "MN", ["Ulan Bator"]],
  // Southeast Asia
  ["Manila", "PH"], ["Quezon City", "PH"], ["Cebu City", "PH"], ["Davao City", "PH"], ["Jakarta", "ID"], ["Surabaya", "ID"], ["Bandung", "ID"], ["Medan", "ID"],
  ["Denpasar", "ID", ["Bali"]], ["Yogyakarta", "ID"], ["Bangkok", "TH"], ["Chiang Mai", "TH"], ["Phuket", "TH"], ["Ho Chi Minh City", "VN", ["Saigon"]], ["Hanoi", "VN"],
  ["Da Nang", "VN"], ["Kuala Lumpur", "MY"], ["Penang", "MY", ["George Town"]], ["Johor Bahru", "MY"], ["Kuching", "MY"], ["Singapore", "SG"],
  ["Yangon", "MM", ["Rangoon"]], ["Mandalay", "MM"], ["Phnom Penh", "KH"], ["Siem Reap", "KH"], ["Vientiane", "LA"], ["Bandar Seri Begawan", "BN"], ["Dili", "TL"],
  // Central and West Asia, Middle East
  ["Tashkent", "UZ"], ["Samarkand", "UZ"], ["Almaty", "KZ"], ["Astana", "KZ"], ["Bishkek", "KG"], ["Dushanbe", "TJ"], ["Ashgabat", "TM"],
  ["Tehran", "IR"], ["Isfahan", "IR"], ["Mashhad", "IR"], ["Shiraz", "IR"], ["Tabriz", "IR"], ["Baghdad", "IQ"], ["Erbil", "IQ"], ["Basra", "IQ"],
  ["Istanbul", "TR"], ["Ankara", "TR"], ["Izmir", "TR"], ["Antalya", "TR"], ["Riyadh", "SA"], ["Jeddah", "SA"], ["Mecca", "SA", ["Makkah"]], ["Dammam", "SA"],
  ["Dubai", "AE"], ["Abu Dhabi", "AE"], ["Sharjah", "AE"], ["Doha", "QA"], ["Kuwait City", "KW"], ["Manama", "BH"], ["Muscat", "OM"], ["Sanaa", "YE", ["Sana'a"]], ["Aden", "YE"],
  ["Amman", "JO"], ["Beirut", "LB"], ["Damascus", "SY"], ["Aleppo", "SY"], ["Jerusalem", "IL"], ["Tel Aviv", "IL"], ["Haifa", "IL"], ["Ramallah", "PS"], ["Gaza", "PS"],
  ["Nicosia", "CY"], ["Limassol", "CY"], ["Tbilisi", "GE"], ["Yerevan", "AM"], ["Baku", "AZ"],
  // Africa
  ["Lagos", "NG"], ["Abuja", "NG"], ["Ibadan", "NG"], ["Kano", "NG"], ["Port Harcourt", "NG"], ["Enugu", "NG"], ["Benin City", "NG"],
  ["Accra", "GH"], ["Kumasi", "GH"], ["Nairobi", "KE"], ["Mombasa", "KE"], ["Kisumu", "KE"], ["Addis Ababa", "ET"], ["Dire Dawa", "ET"],
  ["Cairo", "EG"], ["Alexandria", "EG"], ["Giza", "EG"], ["Johannesburg", "ZA"], ["Cape Town", "ZA"], ["Durban", "ZA"], ["Pretoria", "ZA"], ["Soweto", "ZA"],
  ["Casablanca", "MA"], ["Rabat", "MA"], ["Marrakesh", "MA", ["Marrakech"]], ["Fez", "MA", ["Fes"]], ["Tangier", "MA"], ["Algiers", "DZ"], ["Oran", "DZ"],
  ["Tunis", "TN"], ["Tripoli", "LY"], ["Benghazi", "LY"], ["Khartoum", "SD"], ["Omdurman", "SD"], ["Juba", "SS"],
  ["Dar es Salaam", "TZ"], ["Dodoma", "TZ"], ["Zanzibar City", "TZ"], ["Arusha", "TZ"], ["Kampala", "UG"], ["Kigali", "RW"], ["Bujumbura", "BI"],
  ["Kinshasa", "CD"], ["Lubumbashi", "CD"], ["Goma", "CD"], ["Brazzaville", "CG"], ["Luanda", "AO"], ["Lusaka", "ZM"], ["Harare", "ZW"], ["Bulawayo", "ZW"],
  ["Maputo", "MZ"], ["Lilongwe", "MW"], ["Blantyre", "MW"], ["Gaborone", "BW"], ["Windhoek", "NA"], ["Maseru", "LS"], ["Mbabane", "SZ"], ["Antananarivo", "MG"],
  ["Port Louis", "MU"], ["Victoria", "SC"], ["Moroni", "KM"], ["Djibouti", "DJ"], ["Mogadishu", "SO"], ["Hargeisa", "SO"], ["Asmara", "ER"],
  ["Dakar", "SN"], ["Touba", "SN"], ["Abidjan", "CI"], ["Yamoussoukro", "CI"], ["Bamako", "ML"], ["Ouagadougou", "BF"], ["Niamey", "NE"], ["Conakry", "GN"],
  ["Freetown", "SL"], ["Monrovia", "LR"], ["Lomé", "TG", ["Lome"]], ["Cotonou", "BJ"], ["Porto-Novo", "BJ"], ["Banjul", "GM"], ["Bissau", "GW"], ["Praia", "CV"],
  ["Nouakchott", "MR"], ["N'Djamena", "TD"], ["Yaoundé", "CM", ["Yaounde"]], ["Douala", "CM"], ["Bangui", "CF"], ["Libreville", "GA"], ["Malabo", "GQ"], ["São Tomé", "ST", ["Sao Tome"]],
  // Europe
  ["London", "GB"], ["Manchester", "GB"], ["Birmingham", "GB"], ["Liverpool", "GB"], ["Leeds", "GB"], ["Glasgow", "GB"], ["Edinburgh", "GB"], ["Cardiff", "GB"],
  ["Belfast", "GB"], ["Bristol", "GB"], ["Newcastle upon Tyne", "GB", ["Newcastle"]], ["Leicester", "GB"], ["Sheffield", "GB"], ["Nottingham", "GB"],
  ["Dublin", "IE"], ["Cork", "IE"], ["Galway", "IE"], ["Paris", "FR"], ["Marseille", "FR"], ["Lyon", "FR"], ["Toulouse", "FR"], ["Nice", "FR"], ["Lille", "FR"], ["Bordeaux", "FR"], ["Strasbourg", "FR"],
  ["Berlin", "DE"], ["Hamburg", "DE"], ["Munich", "DE", ["München"]], ["Cologne", "DE", ["Köln"]], ["Frankfurt", "DE"], ["Stuttgart", "DE"], ["Düsseldorf", "DE", ["Dusseldorf"]], ["Leipzig", "DE"], ["Dresden", "DE"],
  ["Madrid", "ES"], ["Barcelona", "ES"], ["Valencia", "ES"], ["Seville", "ES", ["Sevilla"]], ["Bilbao", "ES"], ["Málaga", "ES", ["Malaga"]], ["Lisbon", "PT", ["Lisboa"]], ["Porto", "PT"],
  ["Rome", "IT", ["Roma"]], ["Milan", "IT", ["Milano"]], ["Naples", "IT", ["Napoli"]], ["Turin", "IT", ["Torino"]], ["Florence", "IT", ["Firenze"]], ["Bologna", "IT"], ["Palermo", "IT"], ["Venice", "IT"],
  ["Amsterdam", "NL"], ["Rotterdam", "NL"], ["The Hague", "NL", ["Den Haag"]], ["Utrecht", "NL"], ["Brussels", "BE"], ["Antwerp", "BE"], ["Ghent", "BE"], ["Luxembourg", "LU"],
  ["Zurich", "CH", ["Zürich"]], ["Geneva", "CH"], ["Bern", "CH"], ["Basel", "CH"], ["Vienna", "AT", ["Wien"]], ["Salzburg", "AT"], ["Graz", "AT"],
  ["Copenhagen", "DK"], ["Aarhus", "DK"], ["Stockholm", "SE"], ["Gothenburg", "SE", ["Göteborg"]], ["Malmö", "SE", ["Malmo"]], ["Oslo", "NO"], ["Bergen", "NO"],
  ["Helsinki", "FI"], ["Tampere", "FI"], ["Reykjavík", "IS", ["Reykjavik"]], ["Tallinn", "EE"], ["Riga", "LV"], ["Vilnius", "LT"],
  ["Warsaw", "PL"], ["Kraków", "PL", ["Krakow"]], ["Wrocław", "PL", ["Wroclaw"]], ["Gdańsk", "PL", ["Gdansk"]], ["Poznań", "PL", ["Poznan"]], ["Łódź", "PL", ["Lodz"]],
  ["Prague", "CZ"], ["Brno", "CZ"], ["Bratislava", "SK"], ["Budapest", "HU"], ["Debrecen", "HU"], ["Bucharest", "RO"], ["Cluj-Napoca", "RO"], ["Iași", "RO", ["Iasi"]],
  ["Sofia", "BG"], ["Plovdiv", "BG"], ["Athens", "GR"], ["Thessaloniki", "GR"], ["Belgrade", "RS"], ["Novi Sad", "RS"], ["Zagreb", "HR"], ["Split", "HR"],
  ["Ljubljana", "SI"], ["Sarajevo", "BA"], ["Podgorica", "ME"], ["Skopje", "MK"], ["Tirana", "AL"], ["Pristina", "XK"], ["Valletta", "MT"],
  ["Kyiv", "UA", ["Kiev"]], ["Kharkiv", "UA"], ["Odesa", "UA", ["Odessa"]], ["Lviv", "UA"], ["Dnipro", "UA"], ["Chișinău", "MD", ["Chisinau"]], ["Minsk", "BY"],
  ["Moscow", "RU"], ["Saint Petersburg", "RU", ["St Petersburg"]], ["Novosibirsk", "RU"], ["Yekaterinburg", "RU"], ["Kazan", "RU"], ["Vladivostok", "RU"],
  ["Monaco", "MC"], ["Andorra la Vella", "AD"], ["San Marino", "SM"], ["Vaduz", "LI"],
  // North America
  ["New York", "US", ["New York City", "NYC"]], ["Los Angeles", "US", ["LA"]], ["Chicago", "US"], ["Houston", "US"], ["Phoenix", "US"], ["Philadelphia", "US"],
  ["San Antonio", "US"], ["San Diego", "US"], ["Dallas", "US"], ["Austin", "US"], ["San Jose", "US"], ["San Francisco", "US"], ["Seattle", "US"], ["Denver", "US"],
  ["Boston", "US"], ["Washington, D.C.", "US", ["Washington DC", "DC"]], ["Atlanta", "US"], ["Miami", "US"], ["Detroit", "US"], ["Minneapolis", "US"],
  ["Portland", "US"], ["Las Vegas", "US"], ["Nashville", "US"], ["New Orleans", "US"], ["Baltimore", "US"], ["Pittsburgh", "US"], ["Cleveland", "US"],
  ["Columbus", "US"], ["Indianapolis", "US"], ["Charlotte", "US"], ["Salt Lake City", "US"], ["Kansas City", "US"], ["St. Louis", "US", ["Saint Louis"]],
  ["Honolulu", "US"], ["Anchorage", "US"], ["Albuquerque", "US"], ["Sacramento", "US"], ["Oakland", "US"], ["Tampa", "US"], ["Orlando", "US"], ["Raleigh", "US"],
  ["Milwaukee", "US"], ["Cincinnati", "US"], ["Memphis", "US"], ["Louisville", "US"], ["Oklahoma City", "US"], ["Tucson", "US"], ["El Paso", "US"], ["Buffalo", "US"],
  ["Toronto", "CA"], ["Montreal", "CA", ["Montréal"]], ["Vancouver", "CA"], ["Calgary", "CA"], ["Edmonton", "CA"], ["Ottawa", "CA"], ["Winnipeg", "CA"],
  ["Quebec City", "CA", ["Québec"]], ["Halifax", "CA"], ["Victoria", "CA"], ["Saskatoon", "CA"], ["Regina", "CA"], ["St. John's", "CA"], ["Iqaluit", "CA"],
  ["Mexico City", "MX", ["CDMX", "Ciudad de México"]], ["Guadalajara", "MX"], ["Monterrey", "MX"], ["Puebla", "MX"], ["Tijuana", "MX"], ["Mérida", "MX", ["Merida"]],
  ["Cancún", "MX", ["Cancun"]], ["Oaxaca", "MX"], ["León", "MX", ["Leon"]], ["Querétaro", "MX", ["Queretaro"]],
  // Central America and the Caribbean
  ["Guatemala City", "GT"], ["San Salvador", "SV"], ["Tegucigalpa", "HN"], ["San Pedro Sula", "HN"], ["Managua", "NI"], ["San José", "CR"], ["Panama City", "PA"], ["Belize City", "BZ"],
  ["Havana", "CU", ["La Habana"]], ["Santiago de Cuba", "CU"], ["Santo Domingo", "DO"], ["Santiago de los Caballeros", "DO"], ["Port-au-Prince", "HT"], ["Kingston", "JM"],
  ["San Juan", "PR"], ["Port of Spain", "TT"], ["Bridgetown", "BB"], ["Nassau", "BS"], ["Castries", "LC"], ["St. George's", "GD"], ["Kingstown", "VC"], ["Roseau", "DM"],
  ["Basseterre", "KN"], ["St. John's", "AG"], ["Willemstad", "CW"], ["Oranjestad", "AW"], ["Fort-de-France", "MQ"], ["Pointe-à-Pitre", "GP"],
  // South America
  ["São Paulo", "BR", ["Sao Paulo"]], ["Rio de Janeiro", "BR"], ["Brasília", "BR", ["Brasilia"]], ["Salvador", "BR"], ["Fortaleza", "BR"], ["Belo Horizonte", "BR"],
  ["Manaus", "BR"], ["Curitiba", "BR"], ["Recife", "BR"], ["Porto Alegre", "BR"], ["Belém", "BR", ["Belem"]], ["Florianópolis", "BR", ["Florianopolis"]],
  ["Buenos Aires", "AR"], ["Córdoba", "AR", ["Cordoba"]], ["Rosario", "AR"], ["Mendoza", "AR"], ["Santiago", "CL"], ["Valparaíso", "CL", ["Valparaiso"]], ["Concepción", "CL"],
  ["Lima", "PE"], ["Arequipa", "PE"], ["Cusco", "PE", ["Cuzco"]], ["Bogotá", "CO", ["Bogota"]], ["Medellín", "CO", ["Medellin"]], ["Cali", "CO"], ["Barranquilla", "CO"], ["Cartagena", "CO"],
  ["Caracas", "VE"], ["Maracaibo", "VE"], ["Valencia", "VE"], ["Quito", "EC"], ["Guayaquil", "EC"], ["La Paz", "BO"], ["Santa Cruz de la Sierra", "BO"], ["Sucre", "BO"],
  ["Asunción", "PY", ["Asuncion"]], ["Montevideo", "UY"], ["Georgetown", "GY"], ["Paramaribo", "SR"], ["Cayenne", "GF"],
  // Oceania
  ["Sydney", "AU"], ["Melbourne", "AU"], ["Brisbane", "AU"], ["Perth", "AU"], ["Adelaide", "AU"], ["Canberra", "AU"], ["Hobart", "AU"], ["Darwin", "AU"], ["Gold Coast", "AU"],
  ["Auckland", "NZ"], ["Wellington", "NZ"], ["Christchurch", "NZ"], ["Dunedin", "NZ"], ["Suva", "FJ"], ["Port Moresby", "PG"], ["Apia", "WS"], ["Nuku'alofa", "TO"],
  ["Honiara", "SB"], ["Port Vila", "VU"], ["Nouméa", "NC", ["Noumea"]], ["Papeete", "PF"], ["Tarawa", "KI"], ["Majuro", "MH"], ["Palikir", "FM"], ["Koror", "PW"], ["Funafuti", "TV"], ["Yaren", "NR"], ["Hagåtña", "GU", ["Hagatna"]],
];

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface CityMatch {
  city: string;
  countryCode: string;
}

/**
 * Cities whose name, alias or country starts with (or contains a word starting with) the
 * query. Accent-insensitive. `countryNames` maps codes to display names for country search.
 */
export function searchCities(query: string, countryNames: Record<string, string>, limit = 8): CityMatch[] {
  const q = fold(query.trim());
  if (!q) return [];
  const starts: CityMatch[] = [];
  const words: CityMatch[] = [];
  for (const [city, cc, aliases] of CITIES) {
    const names = [city, ...(aliases ?? [])].map(fold);
    if (names.some((n) => n.startsWith(q))) starts.push({ city, countryCode: cc });
    else if (names.some((n) => n.split(/[\s\-,.']+/).some((w) => w.startsWith(q))) || fold(countryNames[cc] ?? "").startsWith(q)) words.push({ city, countryCode: cc });
    if (starts.length >= limit) break;
  }
  return [...starts, ...words].slice(0, limit);
}

export function isListedCity(city: string, countryCode: string): boolean {
  return CITIES.some(([c, cc]) => c === city && cc === countryCode);
}
