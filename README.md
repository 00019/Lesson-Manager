# Lesson Manager

A desktop app for managing students, topics and lessons, built with Electron, React and TypeScript.

## Requirements

- [Node.js](https://nodejs.org) 22.12 or newer (includes npm)
- [Git](https://git-scm.com), if you want version control
- An internet connection for the first install and for Google features

## Development setup

Run these in the folder that contains `package.json`:

```bash
npm install
npm run dev
```

`npm install` also downloads Electron and prepares the database module for your computer. If you copied `node_modules` from another computer, delete it first.

| Command             | What it does                       |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Runs the app in development mode   |
| `npm start`         | Previews an already built app      |
| `npm run build`     | Type checks and builds into `out/` |
| `npm run typecheck` | Checks TypeScript types            |
| `npm run format`    | Formats all files with Prettier    |
| `npm run lint`      | Checks the code with ESLint        |

## Building installers

Build on the operating system you are building for.

| System  | Command               | Result in `dist/`               |
| ------- | --------------------- | ------------------------------- |
| macOS   | `npm run build:mac`   | `.dmg`                          |
| Windows | `npm run build:win`   | `-setup.exe`                    |
| Linux   | `npm run build:linux` | `.AppImage`, `.snap` and `.deb` |

`npm run build:unpack` creates an unpackaged app for quick testing.

- **macOS:** the app is not notarized. If macOS blocks it, open **System Settings > Privacy & Security** and choose **Open Anyway**.
- **Windows:** the installer is not code signed. If SmartScreen appears, choose **More info > Run anyway**.
- **Linux:** the `.snap` target needs `snapcraft`. Remove `snap` from `linux.target` in `electron-builder.yml` if you do not need it.

## Google Drive and Gmail setup

1. In the [Google Cloud Console](https://console.cloud.google.com), create a project.
2. Enable the **Gmail API** and the **Google Drive API**.
3. Set up the OAuth consent screen. While it is in testing mode, add your Google address as a test user.
4. Create an OAuth client ID of type **Desktop app**.
5. In the app, open **Settings**, enter the Client ID and Client Secret, then connect Gmail and Google Drive.

In testing mode, Google expires the connection after about 7 days, so you will need to reconnect.

## Students

- **Inactive** students stay in the list and keep their lesson assignments, but are left out of lesson emails sent from the Lessons page.
- Deleting a student removes the student and their lesson assignments. Lessons and lesson files are kept.

## Email

Nothing is sent automatically. The app opens Gmail in your browser, and you check the recipients and press **Send**.

### One student

Click the envelope next to a student.

- **Write in Gmail** opens a blank message. Without a saved address, the recipient is `[Firstname's email]`; replace it.
- **Email a lesson** creates a Gmail draft with the lesson zip attached.

### A lesson

Click the envelope on an archived lesson. Every assigned Active student is included. With several students, choose **Email all** (one draft, using BCC) or **Email separately** (one draft each, usually in separate tabs).

Gmail does not allow a draft with an invalid address, so a student without one appears as `[Firstname's email]` backed by a dummy `add-email-1@example.com` address. Delete that entry and type the real address before sending. A message sent to the dummy address is not delivered.

With no assigned Active students, the draft has no recipients.

### Large lessons

Attachments are limited to 25 MB. A larger archived lesson is sent as a Google Drive link. Access is shared only with saved addresses, so share the file yourself in Drive for any address you type into Gmail.

## Lesson files

### Storage

The database (`tutoring.sqlite`) and the `lessons` folder are in the app's data folder:

- macOS: `~/Library/Application Support/Lesson Manager`
- Windows: `%APPDATA%\Lesson Manager`
- Linux: `~/.config/Lesson Manager`

### Archiving and restoring

**Archive** uploads a lesson to Google Drive and removes the local files. **Unarchive** downloads them again and moves the Drive copy to the Drive bin.

### Exporting

**Export** saves one or more lessons as folders or zip files. The app cannot import an export back in.

### Backups

**Settings > Export full backup** saves the database and the `lessons` folder into a new dated folder. Archived lessons are not included, because they are in Google Drive. **Export database backup** saves the database only.

To restore, quit the app, then replace `tutoring.sqlite` and the `lessons` folder in the data folder with the ones from your backup. On a different computer, enter your Google credentials and reconnect.

Keep backups private, as they hold student details.

## Git

```bash
git status
git add .
git commit -m "Describe the change"
git push
```

Check `git status` before committing. Never commit database files, backups, lesson files, exports, student details, OAuth client secrets or `.env` files. `.gitignore` covers database and `.env` files, but not a downloaded `client_secret_*.json`, exported zips or a copied `lessons` folder, so keep those outside the project.
