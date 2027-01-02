import '../assets/main.css'
import '../assets/dialogs.css'
import './remote.css'

import { createRoot } from 'react-dom/client'
import type { Lesson, Student } from '../../../shared/types'
import LessonForm from '../pages/lessons/LessonForm'
import type { Topic } from '../pages/lessons/topicLabel'
import LessonWorkspace from '../workspace/LessonWorkspace'
import { installRemoteApi } from './api'

const banner = document.createElement('p')
banner.className = 'connection-banner'
banner.hidden = true
banner.textContent = 'Disconnected. Changes made now are not saved. Open a new link.'
document.body.append(banner)

installRemoteApi((connected) => {
    banner.hidden = connected
})

interface Details {
    lesson: Lesson
    students: Student[]
    topics: Topic[]
}

async function start(): Promise<void> {
    const response = await fetch('/rpc', {
        method: 'POST',
        body: JSON.stringify({ method: 'details', args: [] })
    })
    const { lesson, students, topics } = (await response.json()) as Details

    createRoot(document.getElementById('root')!).render(
        <LessonWorkspace
            lesson={lesson}
            start="follow"
            audio={null}
            remoteDevice
            details={
                <LessonForm
                    lesson={lesson}
                    students={students}
                    topics={topics}
                    onSaved={async () => undefined}
                />
            }
        />
    )
}

void start()
