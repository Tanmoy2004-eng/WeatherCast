
// Get HTML element by ID
const $ = id => document.getElementById(id);

// Global variables
let data;
let place;
let request = 0;

// Get saved temperature unit
let fahrenheit = localStorage.getItem('unit') === 'F';


// Weather conditions and icons
const weather = c =>
    c === 0  ? ['Clear sky', '☀️'] :
    c <= 2   ? ['Partly cloudy', '🌤️'] :
    c === 3  ? ['Overcast', '☁️'] :
    c <= 48  ? ['Fog', '🌫️'] :
    c <= 57  ? ['Drizzle', '🌦️'] :
    c <= 67  ? ['Rain', '🌧️'] :
    c <= 77  ? ['Snow', '❄️'] :
    c <= 82  ? ['Rain showers', '🌦️'] :
    c <= 86  ? ['Snow showers', '🌨️'] :
               ['Thunderstorm', '⛈️'];


// Temperature conversion
const temp = n =>
    `${Math.round(fahrenheit ? n * 9 / 5 + 32 : n)}°${fahrenheit ? 'F' : 'C'}`;


// Extract time
const time = s => s.slice(11, 16);


// Format date
const day = s =>
    new Date(s + 'T12:00:00').toLocaleDateString('en', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });


// Fetch API data
async function json(url) {

    const r = await fetch(url);

    if (!r.ok) {
        throw Error(
            'Weather service unavailable. Please try again.'
        );
    }

    return r.json();
}


// Load weather information
async function load(resolve) {

    const token = ++request;

    $('status').textContent = 'Loading weather…';

    try {

        const p = await resolve();

        const params = new URLSearchParams({

            latitude: p.latitude,

            longitude: p.longitude,

            timezone: 'auto',

            current:
                'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m',

            hourly:
                'temperature_2m,weather_code',

            daily:
                'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',

            forecast_days: 7

        });

        const result = await json(
            'https://api.open-meteo.com/v1/forecast?' + params
        );

        // Ignore outdated requests
        if (token !== request) {
            return;
        }

        data = result;

        place = p;

        // Save location
        localStorage.setItem(
            'place',
            JSON.stringify(p)
        );

        // Display weather information
        render();

        $('status').textContent = '';

    } catch (e) {

        if (token === request) {

            $('status').textContent =
                e.message || 'Unable to load weather.';

        }

    }

}


// Search weather by city name
function search(name) {

    return load(async () => {

        const r = await json(

            'https://geocoding-api.open-meteo.com/v1/search?' +

            new URLSearchParams({

                name,

                count: 1,

                language: 'en'

            })

        );

        if (!r.results?.length) {

            throw Error(
                'City not found. Check the spelling.'
            );

        }

        const p = r.results[0];

        return {

            ...p,

            label: [
                p.name,
                p.admin1,
                p.country
            ]
                .filter(Boolean)
                .join(', ')

        };

    });

}


// Create weather information cards
function tile(label, value, extra = '') {

    const el = document.createElement('article');

    el.className = 'tile';

    const a = document.createElement('div');

    a.textContent = label;

    const b = document.createElement('strong');

    b.textContent = value;

    el.append(a, b);

    if (extra) {

        const c = document.createElement('div');

        c.textContent = extra;

        el.append(c);

    }

    return el;

}


// Render weather dashboard
function render() {

    const c = data.current;

    const d = data.daily;

    const h = data.hourly;

    const w = weather(c.weather_code);


    // Show dashboard
    $('dashboard').hidden = false;


    // Display location
    $('place').textContent = place.label;


    // Display date and time
    $('date').textContent =
        day(c.time.slice(0, 10)) +
        ' · ' +
        time(c.time) +
        ' local time';


    // Display current temperature
    $('temp').textContent =
        temp(c.temperature_2m);


    // Display weather condition
    $('condition').textContent = w[0];


    // Display weather icon
    $('symbol').textContent = w[1];


    // Display feels-like temperature
    $('feels').textContent =
        'Feels like ' + temp(c.apparent_temperature);


    // Display weather metrics
    $('metrics').replaceChildren(

        ...[

            [
                '💧 Humidity',
                c.relative_humidity_2m + '%'
            ],

            [
                '💨 Wind',
                c.wind_speed_10m + ' km/h'
            ],

            [
                '◉ Pressure',
                c.surface_pressure + ' hPa'
            ],

            [
                '🌅 Sunrise',
                time(d.sunrise[0])
            ],

            [
                '🌇 Sunset',
                time(d.sunset[0])
            ]

        ].map(x => tile(...x))

    );


    // Find current hourly forecast
    let start = h.time.findIndex(
        t => t >= c.time
    );

    start = Math.max(0, start);


    // Display next 24 hours forecast
    $('hourly').replaceChildren(

        ...h.time
            .slice(start, start + 24)
            .map((t, j) =>

                tile(

                    time(t),

                    weather(
                        h.weather_code[start + j]
                    )[1],

                    temp(
                        h.temperature_2m[start + j]
                    )

                )

            )

    );


    // Display seven-day weather forecast
    $('daily').replaceChildren(

        ...d.time.map((t, i) =>

            tile(

                day(t),

                weather(d.weather_code[i])[1],

                temp(d.temperature_2m_max[i]) +
                ' / ' +
                temp(d.temperature_2m_min[i])

            )

        )

    );

}


// Handle city search form
$('search').addEventListener('submit', e => {

    e.preventDefault();

    search(
        $('city').value.trim()
    );

});


// Switch Celsius and Fahrenheit
$('unit').onclick = () => {

    fahrenheit = !fahrenheit;

    localStorage.setItem(
        'unit',
        fahrenheit ? 'F' : 'C'
    );

    if (data) {

        render();

    }

};


// Detect user's current location
$('loc').onclick = () => {

    if (!navigator.geolocation) {

        $('status').textContent =
            'Location is not supported.';

        return;

    }

    load(() =>

        new Promise((resolve, reject) => {

            navigator.geolocation.getCurrentPosition(

                p => resolve({

                    latitude: p.coords.latitude,

                    longitude: p.coords.longitude,

                    label: 'Current location'

                }),

                () => reject(

                    Error(
                        'Location unavailable. Allow permission or search a city.'
                    )

                ),

                {
                    timeout: 15000
                }

            );

        })

    );

};


// Retrieve previously saved location
let saved;

try {

    saved = JSON.parse(
        localStorage.getItem('place')
    );

} catch {

}


// Load saved location or default city
if (saved?.label) {

    load(() => saved);

} else {

    search('Kolkata');

}
