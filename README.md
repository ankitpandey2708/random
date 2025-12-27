# Lucky Link Draw 🎲

A distinctive Google Apps Script web app for randomly selecting links from categorized lists. Features a vintage luxury raffle ticket aesthetic with refined typography and satisfying animations.

## ✨ Features

- **Random Selection**: Pick random URLs from categorized lists stored in Google Sheets
- **Category Filtering**: Choose specific categories or get random picks across all
- **Fast JSON API**: Client-side fetching for instant category switching
- **Production UI**: Vintage lucky draw aesthetic with brass accents and micro-interactions
- **Link Extraction**: Supports rich text links, HYPERLINK formulas, and plain URLs
- **Responsive Design**: Works seamlessly on desktop and mobile

## 🎨 Design

The interface features a **Vintage Lucky Draw meets Swiss Typography** aesthetic:
- Deep forest green and warm gold color palette
- Playfair Display (serif) + IBM Plex Mono typography
- Multi-layered ticket-inspired result cards
- Orchestrated animations and satisfying interactions
- Textured backgrounds and geometric details

See [DESIGN.md](DESIGN.md) for comprehensive design documentation.

## 📋 Setup

1. Create a Google Sheet with data in Sheet1:
   - Column A: Category names
   - Column B: URLs (plain text, rich text links, or HYPERLINK formulas)

2. Open Apps Script (Extensions → Apps Script)

3. Copy the contents of `Code.gs` into your script editor

4. Update the `WEBAPP_URL` variable with your deployed web app URL

5. Deploy as web app:
   - Click Deploy → New deployment
   - Select type: Web app
   - Execute as: Me
   - Who has access: Anyone
   - Click Deploy

6. Copy the deployment URL and update `WEBAPP_URL` in the script

## 🔗 Usage

### Web Interface

Visit your deployed web app URL to:
- Select a category from the dropdown
- Click "Draw Again" to get random URLs from that category
- Links open in new tabs

### JSON API

Fetch random links programmatically:

```
GET https://your-webapp-url/exec?format=json&category=CATEGORY_NAME
```

Response:
```json
{
  "ok": true,
  "chosen": {
    "sheetRow": 5,
    "category": "Articles",
    "url": "https://example.com"
  },
  "categories": ["Articles", "Videos", "Tools"]
}
```

## 📁 Files

- `Code.gs` - Google Apps Script source code
- `index.html` - iframe wrapper for embedding
- `DESIGN.md` - Design system documentation
- `README.md` - This file

## 🎯 Live Demo

The app is embedded via iframe in `index.html` and deployed at:
`https://script.google.com/macros/s/AKfycbxkWdcE-FlS64GwMdTK4qzu5ppXmlpMY39vnH8cIyH3aikRLkWXm9qvWOJH0LvIh1gx/exec`

## 🛠️ Customization

Edit the CSS variables in `Code.gs` to customize the color scheme:

```javascript
:root {
  --green-deep: #1a3a2e;
  --gold: #d4af37;
  --cream: #f5f1e8;
  --burgundy: #8b2635;
  // ... more variables
}
```

## 📄 License

MIT