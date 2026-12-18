
const API = "https://api.open-meteo.com/v1/forecast";
const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const AIR_API = "https://air-quality-api.open-meteo.com/v1/air-quality";

let currentCity = "Hyderabad";
let latitude = 17.385;
let longitude = 78.4867;
let isCelsius = true;
let currentWeatherData = null;

const $ = (id) => document.getElementById(id);

// WEATHER CODE INFORMATION
function getWeatherInfo(code) {
    if (code === 0) return ["Clear Sky", "☀️"];
    if (code === 1) return ["Mainly Clear", "🌤️"];
    if (code === 2) return ["Partly Cloudy", "⛅"];
    if (code === 3) return ["Overcast", "☁️"];
    if ([45, 48].includes(code)) return ["Foggy", "🌫️"];
    if ([51, 53, 55, 56, 57].includes(code)) return ["Drizzle", "🌦️"];
    if ([61, 63, 65, 66, 67].includes(code)) return ["Rainy", "🌧️"];
    if ([71, 73, 75, 77].includes(code)) return ["Snowy", "❄️"];
    if ([80, 81, 82].includes(code)) return ["Rain Showers", "🌧️"];
    if ([85, 86].includes(code)) return ["Snow Showers", "🌨️"];
    if ([95, 96, 99].includes(code)) return ["Thunderstorm", "⛈️"];

    return ["Unknown Weather", "🌤️"];
}

// DATE AND TIME
function formatTime(value) {
    if (!value) return "--:--";

    const date = new Date(value);

    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function showDate() {
    $("dateText").textContent = new Date().toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

// FETCH DATA WITH TIMEOUT
async function getJSON(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
        const response = await fetch(url, {
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error("Weather service returned an error.");
        }

        return await response.json();
    } finally {
        clearTimeout(timeout);
    }
}

// STARTUP SCREEN
function closeSplash() {
    $("connectionMessage").textContent = "Weather data connected successfully!";
    $("loadingLine").style.display = "none";

    setTimeout(() => {
        $("splashScreen").classList.add("hide");
    }, 900);
}

function showConnectionError(message) {
    $("connectionMessage").textContent = message;
    $("loadingLine").style.display = "none";
    $("retryButton").style.display = "block";
}

function startLoading() {
    $("connectionMessage").textContent = "Connecting to weather services...";
    $("loadingLine").style.display = "block";
    $("retryButton").style.display = "none";
    $("splashScreen").classList.remove("hide");
}

// FIND CITY
async function findCity(city) {
    const url = `${GEO_API}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

    const data = await getJSON(url);

    if (!data.results || data.results.length === 0) {
        throw new Error("City not found. Please check the city name.");
    }

    const result = data.results[0];

    latitude = result.latitude;
    longitude = result.longitude;
    currentCity = result.name;

    return result;
}

// LOAD WEATHER
async function loadWeather(city = currentCity) {
    startLoading();

    try {
        if (!navigator.onLine) {
            throw new Error("You are offline. Please check your internet connection.");
        }

        await findCity(city);

        const url =
            `${API}?latitude=${latitude}` +
            `&longitude=${longitude}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,uv_index` +
            `&hourly=temperature_2m` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max` +
            `&timezone=auto&forecast_days=7`;

        const data = await getJSON(url);

        currentWeatherData = data;

        renderWeather(data);
        await loadAirQuality();

        closeSplash();

    } catch (error) {
        console.error("Weather error:", error);

        if (!navigator.onLine) {
            showConnectionError(
                "No internet connection. Please connect to the internet and try again."
            );
        } else if (error.name === "AbortError") {
            showConnectionError(
                "The weather server is taking too long. Please try again."
            );
        } else {
            showConnectionError(
                error.message || "Unable to load weather. Please try again."
            );
        }
    }
}

// DISPLAY WEATHER
function renderWeather(data) {
    const current = data.current;
    const daily = data.daily;

    const info = getWeatherInfo(current.weather_code);

    $("cityName").textContent = currentCity;
    $("temperature").textContent =
        `${Math.round(isCelsius ? current.temperature_2m : current.temperature_2m * 9 / 5 + 32)}°`;

    $("weatherDescription").textContent = info[0];
    $("weatherIcon").textContent = info[1];

    $("feelsLike").textContent =
        `Feels like ${Math.round(isCelsius ? current.apparent_temperature : current.apparent_temperature * 9 / 5 + 32)}°`;

    $("humidity").textContent = `${current.relative_humidity_2m}%`;
    $("windSpeed").textContent = `${current.wind_speed_10m} km/h`;
    $("pressure").textContent = `${Math.round(current.surface_pressure)} hPa`;
    $("uvIndex").textContent = current.uv_index ?? "--";

    $("sunrise").textContent = formatTime(daily.sunrise[0]);
    $("sunset").textContent = formatTime(daily.sunset[0]);

    showDate();
    renderForecast(daily);
}

// 7-DAY FORECAST
function renderForecast(daily) {
    const grid = $("forecastGrid");
    grid.innerHTML = "";

    for (let i = 0; i < daily.time.length; i++) {
        const date = new Date(daily.time[i] + "T12:00:00");

        const dayName = i === 0
            ? "Today"
            : date.toLocaleDateString("en-US", { weekday: "short" });

        const info = getWeatherInfo(daily.weather_code[i]);

        const max = daily.temperature_2m_max[i];
        const min = daily.temperature_2m_min[i];

        const high = Math.round(
            isCelsius ? max : max * 9 / 5 + 32
        );

        const low = Math.round(
            isCelsius ? min : min * 9 / 5 + 32
        );

        const item = document.createElement("div");
        item.className = "forecast-item";

        item.innerHTML = `
            <p>${dayName}</p>
            <div class="forecast-icon">${info[1]}</div>
            <h3>${high}°</h3>
            <small>${low}°</small>
            <small>${info[0]}</small>
        `;

        grid.appendChild(item);
    }
}

// AIR QUALITY
async function loadAirQuality() {
    try {
        const url =
            `${AIR_API}?latitude=${latitude}` +
            `&longitude=${longitude}` +
            `&current=us_aqi&timezone=auto`;

        const data = await getJSON(url);

        const aqi = data.current?.us_aqi;

        if (aqi === undefined || aqi === null) {
            throw new Error("Air quality unavailable");
        }

        $("airValue").textContent = Math.round(aqi);

        let status = "Good";

        if (aqi > 50) status = "Moderate";
        if (aqi > 100) status = "Unhealthy for sensitive groups";
        if (aqi > 150) status = "Unhealthy";
        if (aqi > 200) status = "Very Unhealthy";
        if (aqi > 300) status = "Hazardous";

        $("airStatus").textContent = status;

    } catch (error) {
        console.error("Air quality error:", error);
        $("airValue").textContent = "--";
        $("airStatus").textContent = "Unavailable";
    }
}

// CITY SEARCH
$("searchButton").addEventListener("click", () => {
    const city = $("cityInput").value.trim();

    if (!city) {
        alert("Please enter a city name.");
        return;
    }

    loadWeather(city);
});

$("cityInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        $("searchButton").click();
    }
});

// CELSIUS / FAHRENHEIT
$("unitToggle").addEventListener("click", () => {
    if (!currentWeatherData) return;

    isCelsius = !isCelsius;
    renderWeather(currentWeatherData);
});

// CURRENT LOCATION
$("locationButton").addEventListener("click", () => {
    if (!navigator.geolocation) {
        alert("Your browser does not support location services.");
        return;
    }

    $("connectionMessage").textContent = "Finding your location...";
    startLoading();

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            latitude = position.coords.latitude;
            longitude = position.coords.longitude;

            try {
                const url =
                    `${API}?latitude=${latitude}` +
                    `&longitude=${longitude}` +
                    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,uv_index` +
                    `&hourly=temperature_2m` +
                    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max` +
                    `&timezone=auto&forecast_days=7`;

                const data = await getJSON(url);

                currentCity = "My Location";
                currentWeatherData = data;

                renderWeather(data);
                await loadAirQuality();

                closeSplash();

            } catch (error) {
                showConnectionError("Unable to load weather for your location.");
            }
        },
        () => {
            showConnectionError(
                "Location permission denied. Please allow location access."
            );
        },
        {
            enableHighAccuracy: true,
            timeout: 10000
        }
    );
});

// RETRY BUTTON
$("retryButton").addEventListener("click", () => {
    loadWeather(currentCity);
});

// INTERNET CONNECTION EVENTS
window.addEventListener("offline", () => {
    showConnectionError(
        "Internet connection lost. Please reconnect and try again."
    );
});

window.addEventListener("online", () => {
    loadWeather(currentCity);
});

// INITIAL LOAD
loadWeather("Hyderabad");

