import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import "./styles/main.scss"


document.querySelector(".startup")?.remove();
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
