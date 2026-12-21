const API_BASE_URL = 'https://dzitalinfo-products.com/dzitalinfo-hotel-rooms-bookings/dzitalinfo-hotel-rooms-bookings-api/api';

export const callApi = async (action, data = {}) => {
    const targetUrl = `${API_BASE_URL}?action=${action}`;
    const requestOptions = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action, ...data })
    };

    // Console logging the API details before sending
    console.log("=== CONSOLE API REQUEST ===");
    console.log("API Action:", action);
    console.log("Target URL:", targetUrl);
    console.log("Request Options:", requestOptions);
    console.log("Request Body Payload:", requestOptions.body);
    console.log("===========================");

    try {
        const response = await fetch(targetUrl, requestOptions);
        
        console.log("=== CONSOLE API RESPONSE STATUS ===");
        console.log("Status Code:", response.status);
        console.log("Status Text:", response.statusText);
        console.log("=================================");

        const result = await response.json();
        
        // Console logging the parsed API response result
        console.log("=== CONSOLE API RESPONSE DATA ===");
        console.log("Result JSON:", result);
        console.log("=================================");

        return result;
    } catch (error) {
        // Console logging any network errors / failed to fetch issues
        console.error("=== CONSOLE API ERROR ===");
        console.error("Fetch/Network Exception:", error);
        console.log("=========================");
        return { error: "Network or connection error occurred. Failed to fetch." };
    }
};