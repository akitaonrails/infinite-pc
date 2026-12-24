# Software library audit

Compared on 2026-12-24 against the active public CDN catalog and the NAS collection. The S3 archive verification covered every NAS installer object listed below, including bundled installation media.

The NAS has **111 titles and 216 images**. The public catalog initially had **62 titles and 111 images**. The `index-software-library-v2.json` release promotes the other 105 installer images while retaining the reviewed OS images, ROMs, and startup snapshots. The NAS archive has all **216** of its indexed installer objects in S3. The audit found and restored four missing Lotus 1-2-3 floppies, the OS/2 Netscape installer, and the Terminate installer.

The exhibit column records catalog assignments. It does not indicate that each installer completed inside each guest. Delphi 6 includes Windows 2000 in the prepared catalog code based on its [published system requirements](https://www.abox.com/documentos/delphi6.pdf#page=3).

Among the historical titles requested earlier, IBM Works, Windows 95 Plus!, JBuilder 4 for Windows 2000, VisualAge for OS/2, Adobe Premiere, QuickTime, mIRC, Winamp, and ICQ have no mountable installer in these catalogs. The promoted release includes Java 2 SDK 1.3.1 and SQL Server 2000 Personal Edition for Windows 2000.

| Title | Assigned exhibits | Promoted release and NAS images | Public CDN images before promotion |
| --- | --- | ---: | ---: |
| 3-D Ultra Pinball: Thrillride | win98se, winme, win2000 | 1 | 1 |
| Adobe Photoshop 5.x | win98se, winme, win2000 | 1 | 0 |
| Age of Empires II: The Age of Kings | win95, win98se, winme | 1 | 1 |
| Age of Empires II: The Conquerors | win98se, winme, win2000 | 1 | 1 |
| Aldus PageMaker 4.0 | win-30, win-31, chicago-58s, win95 | 8 | 0 |
| Alley Cat | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| ARJ 2.41a | msdos-622, freedos | 1 | 0 |
| Borland Delphi 1.0 | win-31 | 1 | 0 |
| Borland Delphi 2.0 | win95 | 1 | 0 |
| Borland Delphi 6 | win98se, winme, win2000 | 1 | 0 |
| Borland JBuilder 2 Standard | win95, winnt-40, win98se | 1 | 0 |
| Borland Paradox 4.5 for DOS | msdos-622, freedos | 2 | 0 |
| Borland Paradox 4.5 for Windows | win-31 | 5 | 0 |
| Borland Paradox 7 | win95 | 1 | 0 |
| Borland Sidekick 1.56 | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| Borland Turbo C 2.0 | pcdos-200, msdos-330, msdos-622, freedos | 6 | 0 |
| Borland Turbo Pascal 5.5 | msdos-330, msdos-622 | 4 | 4 |
| Borland Turbo Pascal 7.0 | msdos-330, msdos-622, freedos | 12 | 0 |
| Bouncing Babies | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| CA-Clipper 5.2 | msdos-622, freedos | 2 | 0 |
| Castle Adventure | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| Castle of the Winds | win-30, win-31 | 1 | 1 |
| Command & Conquer | msdos-622 | 1 | 1 |
| Commander Keen: Invasion of the Vorticons | msdos-622 | 1 | 1 |
| Corel Paradox 9 | win98se, winme, win2000 | 1 | 0 |
| CorelDRAW 10 | win98se, winme, win2000 | 1 | 0 |
| CorelDRAW 3 | win-31 | 1 | 0 |
| CorelDRAW 6 | win95 | 1 | 0 |
| dBASE II 2.4 | pcdos-100, pcdos-200, msdos-4-beta, msdos-330 | 7 | 7 |
| dBASE III Plus | msdos-330 | 2 | 0 |
| Diablo II | win98se, winme, win2000 | 1 | 1 |
| Doom | msdos-622 | 1 | 1 |
| Duke Nukem 3D | msdos-622 | 1 | 1 |
| Epic Pinball | msdos-622 | 1 | 1 |
| FreeDOS packages | freedos | 6 | 6 |
| GeoWrite and GeoDraw | geos | 5 | 5 |
| IBM Java 1.1.8 Toolkit | os2-warp3, os2-warp4 | 1 | 0 |
| IBM Works | os2-warp3, os2-warp4 | 0 | 0 |
| Janitor Joe | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| Lemmings | msdos-622 | 1 | 1 |
| Lotus 1-2-3 Release 1A | pcdos-200, msdos-4-beta, msdos-330 | 4 | 4 |
| Lotus 1-2-3 Release 2 | msdos-330, msdos-622 | 5 | 5 |
| Lotus SmartSuite for OS/2 | os2-warp3, os2-warp4 | 1 | 1 |
| Macromedia Director 8 | win98se, winme, win2000 | 1 | 0 |
| Macromedia Dreamweaver 2 | win95 | 1 | 0 |
| Macromedia Dreamweaver 4 | win98se, winme, win2000 | 1 | 0 |
| Macromedia Flash 4 | win95 | 1 | 0 |
| Macromedia Flash 5 | win98se, winme, win2000 | 1 | 0 |
| Micrografx In-A-Vision | win-101, win-203 | 4 | 0 |
| Microsoft Baseball 2001 | win98se, winme, win2000 | 1 | 1 |
| Microsoft Encarta ’95 | win-31, chicago-58s, win95 | 1 | 1 |
| Microsoft Excel 2.0 | win-203, win-30, win-31 | 5 | 5 |
| Microsoft FoxPro 2.6 for DOS | msdos-622, freedos | 1 | 0 |
| Microsoft FoxPro 2.6 for Windows | win-31 | 7 | 0 |
| Microsoft FrontPage 97 | win95, winnt-40, win98se, winme, win2000 | 1 | 0 |
| Microsoft Office 2000 Professional | win98se, winme, win2000 | 1 | 0 |
| Microsoft Office 4.3 | win-31 | 1 | 0 |
| Microsoft Office 95 | win95 | 1 | 0 |
| Microsoft Office 97 Professional | win95, winnt-40, win98se, winme, win2000 | 1 | 1 |
| Microsoft SQL Server 2000 Personal Edition | win98se, winme, win2000 | 1 | 0 |
| Microsoft Visual Basic 1.0 | win-30 | 3 | 0 |
| Microsoft Visual Basic 3.0 | win-31 | 1 | 0 |
| Microsoft Visual Basic 4.0 | win95 | 1 | 0 |
| Microsoft Visual Basic 6.0 | winnt-40, win98se, winme, win2000 | 1 | 0 |
| Microsoft Visual FoxPro 3.0 | win95 | 1 | 0 |
| Microsoft Visual FoxPro 6.0 | win98se, winme, win2000 | 1 | 0 |
| Microsoft Word 2.0c | win-31, chicago-58s, win95 | 6 | 6 |
| Microsoft Word 5.5 for DOS | msdos-622 | 1 | 1 |
| Nantucket Clipper Summer ′87 | msdos-330, msdos-622 | 5 | 0 |
| Netscape Navigator | win95, winnt-40, win98se, winme, win2000 | 1 | 0 |
| Netscape Navigator 2.02 for OS/2 | os2-warp3, os2-warp4 | 1 | 1 |
| Norton Backup 3.0 for Windows | win-31, chicago-58s | 2 | 2 |
| Norton Commander 2.0 | msdos-330, msdos-622 | 1 | 1 |
| Norton Commander 5.51 | msdos-622 | 3 | 3 |
| Norton Commander for Windows 95 and NT | win95, winnt-40, win98se | 2 | 2 |
| Norton Ghost 2001 | win98se, winme, win2000 | 1 | 1 |
| Norton Navigator for Windows 95 | win95 | 1 | 1 |
| Norton Utilities 2001 | win95, winnt-40, win98se, winme, win2000 | 1 | 1 |
| Norton Utilities 4.00 | msdos-330, msdos-622 | 2 | 2 |
| Norton Utilities 8.0 | win-31, msdos-622, chicago-58s | 4 | 4 |
| PKZIP 1.x | msdos-330, msdos-622 | 1 | 1 |
| PKZIP 2.04g | msdos-622, freedos | 1 | 0 |
| QEMM 97 | msdos-622, win95, win98se | 1 | 1 |
| QEMM-386 5 | msdos-330 | 1 | 1 |
| QEMM-386 6.02 | win-31, msdos-622, chicago-58s | 1 | 1 |
| Quake | msdos-622 | 1 | 1 |
| RAR 2.50 for DOS | msdos-622, freedos | 1 | 0 |
| Rogue | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| SimCity 2000 (DOS) | msdos-622 | 1 | 1 |
| SimCity 2000 (OS/2) | os2-warp3, os2-warp4 | 1 | 1 |
| SimCity 2000 (Windows 95) | win95, win98se, winme | 1 | 1 |
| SkiFree | win-30, win-31 | 1 | 1 |
| Sopwith | msdos-4-beta, msdos-330, msdos-622 | 1 | 1 |
| Springboard The Newsroom Pro | msdos-330, msdos-622 | 4 | 4 |
| StarCraft | win95, win98se, winme | 1 | 1 |
| Sun Java 2 SDK 1.3.1 | win98se, winme, win2000 | 1 | 0 |
| Sun Java Development Kit 1.0.2 | win95, winnt-40 | 1 | 0 |
| Symantec Visual Café for Java 2.0 | win95, winnt-40 | 1 | 0 |
| Terminate 5.0 | msdos-330, msdos-622, freedos | 1 | 1 |
| The New Print Shop 3.0 | msdos-330, msdos-622 | 1 | 1 |
| The Norton Editor 2.0 | msdos-330, msdos-622, freedos | 1 | 0 |
| VisiCalc for IBM PC | pcdos-100, pcdos-200, msdos-4-beta, msdos-330 | 1 | 1 |
| WinTrek | win-30, win-31 | 1 | 1 |
| WinZip 6 | win-31, chicago-58s, win95 | 1 | 0 |
| Wolfenstein 3D | msdos-622 | 1 | 1 |
| WordPerfect 5.1 | msdos-622 | 11 | 0 |
| WordPerfect 5.2 for OS/2 | os2-warp3, os2-warp4 | 1 | 1 |
| WordStar 3.30 | pcdos-100, pcdos-200, msdos-4-beta, msdos-330 | 5 | 5 |
| XTree 1.06 | msdos-330, msdos-622 | 1 | 1 |
| XTreeGold 3.01 | msdos-330, msdos-622, freedos | 2 | 0 |
| Zillions of Games 2 | win98se, winme, win2000 | 1 | 1 |
| Zoo Tycoon | win98se, winme, win2000 | 1 | 1 |
