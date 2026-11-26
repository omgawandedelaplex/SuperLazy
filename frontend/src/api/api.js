import axios from 'axios'

const api = axios.create({
    baseURL:"/api",
    withCredentials:true
})

export default api

// import.meta.env.VITE_API_URL || "http://localhost:8000",