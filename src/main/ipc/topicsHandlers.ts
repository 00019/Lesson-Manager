import { ipcMain } from 'electron'
import { getDatabase } from '../database/database'

export function registerTopicHandlers(): void {
    ipcMain.handle('topics:getAll', () => {
        return getDatabase()
            .prepare(
                `
        SELECT
          t.topic_id,
          t.name,
          t.parent_id,
          p.name AS parent_name
        FROM TOPIC t
        LEFT JOIN TOPIC p ON t.parent_id = p.topic_id
        ORDER BY t.name
      `
            )
            .all()
    })

    ipcMain.handle('topics:getDeleteInfo', (_, id: number, mode: 'all' | 'promote') => {
        const db = getDatabase()

        const topicIds =
            mode === 'all'
                ? (db
                      .prepare(
                          `
            WITH RECURSIVE descendants(topic_id, depth) AS (
              SELECT topic_id, 0 FROM TOPIC WHERE topic_id = ?
              UNION ALL
              SELECT t.topic_id, d.depth + 1
              FROM TOPIC t
              JOIN descendants d ON t.parent_id = d.topic_id
            )
            SELECT topic_id FROM descendants
          `
                      )
                      .all(id) as { topic_id: number }[])
                : [{ topic_id: id }]

        const ids = topicIds.map((topic) => topic.topic_id)

        if (ids.length === 0) {
            return { topics: [], lessons: [] }
        }

        const placeholders = ids.map(() => '?').join(',')

        const affectedTopics = db
            .prepare(
                `
        SELECT topic_id, name
        FROM TOPIC
        WHERE topic_id IN (${placeholders})
      `
            )
            .all(...ids)

        const lessons = db
            .prepare(
                `
        SELECT
          l.lesson_id,
          l.title,
          l.date,
          t.name AS topic_name
        FROM LESSON l
        JOIN TOPIC t ON l.topic_id = t.topic_id
        WHERE l.topic_id IN (${placeholders})
        ORDER BY l.date DESC, l.title
      `
            )
            .all(...ids)

        return { topics: affectedTopics, lessons }
    })

    ipcMain.handle('topics:add', (_, name: string, parentId?: number) => {
        const result = getDatabase()
            .prepare(
                `
        INSERT INTO TOPIC (name, parent_id)
        VALUES (?, ?)
      `
            )
            .run(name.trim(), parentId ?? null)

        return result.lastInsertRowid
    })

    ipcMain.handle('topics:update', (_, id: number, name: string) => {
        const result = getDatabase()
            .prepare('UPDATE TOPIC SET name = ? WHERE topic_id = ?')
            .run(name.trim(), id)

        return result.changes > 0
    })

    ipcMain.handle('topics:delete', (_, id: number, mode: 'all' | 'promote') => {
        const db = getDatabase()

        const deleteTopic = db.transaction(() => {
            const topic = db
                .prepare(
                    `
          SELECT topic_id, parent_id
          FROM TOPIC
          WHERE topic_id = ?
        `
                )
                .get(id) as { topic_id: number; parent_id: number | null } | undefined

            if (!topic) return false

            if (mode === 'promote') {
                db.prepare(
                    `
            UPDATE TOPIC
            SET parent_id = ?
            WHERE parent_id = ?
          `
                ).run(topic.parent_id, id)

                db.prepare(
                    `
            UPDATE LESSON
            SET topic_id = NULL
            WHERE topic_id = ?
          `
                ).run(id)

                db.prepare('DELETE FROM TOPIC WHERE topic_id = ?').run(id)
            } else {
                const descendants = db
                    .prepare(
                        `
            WITH RECURSIVE tree(topic_id, depth) AS (
              SELECT topic_id, 0 FROM TOPIC WHERE topic_id = ?
              UNION ALL
              SELECT t.topic_id, tree.depth + 1
              FROM TOPIC t
              JOIN tree ON t.parent_id = tree.topic_id
            )
            SELECT topic_id
            FROM tree
            ORDER BY depth DESC
          `
                    )
                    .all(id) as { topic_id: number }[]

                const ids = descendants.map((item) => item.topic_id)
                const placeholders = ids.map(() => '?').join(',')

                db.prepare(
                    `
            UPDATE LESSON
            SET topic_id = NULL
            WHERE topic_id IN (${placeholders})
          `
                ).run(...ids)

                const deleteOne = db.prepare('DELETE FROM TOPIC WHERE topic_id = ?')

                for (const topicId of ids) {
                    deleteOne.run(topicId)
                }
            }

            return true
        })

        return deleteTopic()
    })
}
