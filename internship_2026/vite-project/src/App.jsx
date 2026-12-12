import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import About from './pages/About'
import Service from './pages/Service'
import Contact from './pages/Contact'
import Products from './pages/Products'
import Task from './pages/Task'
import Login from './pages/Login'
import Register from './pages/Register'
import AI from './pages/AI'
import LiveChat from './pages/LiveChat'
import './App.css'

const App = () => (
  <>
    <Navbar />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/service" element={<Service />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/products" element={<Products />} />
      <Route path="/tasks" element={<Task />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/ai" element={<AI />} />
      <Route path="/live-chat" element={<LiveChat />} />
    </Routes>
  </>
)

export default App
