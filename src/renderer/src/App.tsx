import { useState } from 'react'
import Sidebar from './components/Sidebar'
import Students from './pages/Students'
import Topics from './pages/Topics'
import Lessons from './pages/Lessons'
import Settings from './pages/Settings'
import './assets/main.css'

function App(): React.JSX.Element {
    const [currentPage, setCurrentPage] = useState('Students')

    return (
        <div className="app-layout">
            <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} />

            {currentPage === 'Students' && <Students />}
            {currentPage === 'Topics' && <Topics />}
            {currentPage === 'Lessons' && <Lessons />}
            {currentPage === 'Settings' && <Settings />}
        </div>
    )
}

export default App
