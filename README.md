# Apps Gallery

A simple website for displaying all your Apps and Libraries from Android, Windows, etc. It can be expanded dynamically based on JS.

![preview](https://apps.federiconavarrete.com/img/apps_preview.jpg)

## i18n Manager

Paste a full Behance gallery URL into **preview**. The manager stores just the project ID and slug, such as `87607183/Projects-Gallery`, in the editable file. It restores the Behance domain and gallery path when generating `apps.min.json` so cached gallery scripts can open the links correctly.

GitHub license files in the same repository are stored as relative paths such as `/blob/master/LICENSE`. The editor and gallery combine this path with the repository address. External license links keep their full URL.

To show **Repository** in an app’s details, select its edition, paste the project URL into **Repository**, and save. The gallery opens the link in a new tab using HTTPS. Clear the field to hide it.

Use **License** to select a preset or choose **Custom** and enter a name, a terms URL, or both. You can replace a preset’s default link with the project’s own license file. A URL without a name appears as **View terms**. Select **Not displayed** to remove the license for that edition. A repository link is optional.

For a public GitHub repository, choosing an open-source preset checks GitHub’s default branch for a matching license file. **Detect from GitHub** can also fill in the license and link. A mismatch keeps your selection and shows a warning. A manually entered link takes priority. Clear the URL before detecting again to replace it. Save the edition to publish the resolved link in the gallery data. GitHub lookups run only in the editor.

Run a local editor for the JSON language files in `js/i18n`:

```bash
npm run i18n:manager
```

Then open `http://localhost:4173`. The manager edits source JSON files and can generate the matching `*.min.json` files for one language or all languages.

Open **technologies.json (shared)** under **Files** to edit the catalog for all languages. Use **Add technology**, give it a unique ID, and choose a type such as `icon` for a CSS class, `img` for a filename in `img/icons`, or `text` for a label. Save, then select the technology in an edition of **apps.json**. Editions store IDs in display order. Keep IDs stable while they are in use.

Saving the catalog rebuilds each language’s gallery bundle. Each `apps.min.json` includes one definition per referenced technology. Deploy the updated gallery script and bundles together when migrating from inline definitions.

Open **Tabs & stores**, select **Android**, and click **Add store** in the desired section. Enter the store name. Under **apps**, select an edition and choose the new **Store**. Save and reload the gallery. Empty stores and tabs stay hidden.

Use **Add tab** to create a tab with an empty section. Set **isVisible** to false to hide a tab temporarily. **Remove tab** removes the tab and its stores but keeps the app editions so you can reassign them.

Choose an edition's **order** to move it within its gallery section. The other cards shift automatically. The editor's A–Z button only changes the navigation list. Saving `apps.json` also updates `apps.min.json`. Reload the gallery to see the new order.

New apps start at the end of the Web section. New and duplicated editions go to the end of their section. Changing an edition's store closes the gap in the previous section and assigns the next available position in the destination.

Enter optional **downloads** text such as `25k+` or `1.5M+` on each edition. Clear the field to hide it in the details popup. Existing numeric counts still display with thousands separators.

## Follow me on

|  LinkedIn  |YouTube|Amazon|Goodreads|Instagram|Cyber Prophets|Sharing Your Stories|TikTok|
|:----------|:------------:|:------------:|:------------:|:------------:|:------------:|:------------:|:------------:|
|[![LinkedIn](https://i.sstatic.net/idQWu.png)](https://www.linkedin.com/in/federiconavarrete)|[![YouTube](https://i.sstatic.net/CFPMR.png)](https://youtube.com/@FedericoNavarrete)|[![Amazon](https://i.sstatic.net/NFOeE.png)](https://www.amazon.com/Federico-Navarrete/e/B08NJTXQRV)|[![Goodreads](https://i.sstatic.net/oBk0g.jpg)](https://www.goodreads.com/author/show/21125413.Federico_Navarrete)|[![Instagram](https://i.sstatic.net/PIfqY.png)](https://www.instagram.com/federico_the_consultant)|[![RedCircle Podcast](https://i.sstatic.net/4XICF.png)](https://redcircle.com/shows/cyber-prophets)|[![RedCircle Podcast](https://i.sstatic.net/4XICF.png)](https://redcircle.com/shows/sharing-your-stories)|[![TikTok](https://i.sstatic.net/pP7X2.png)](https://www.tiktok.com/@federicostories)|
