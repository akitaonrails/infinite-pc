export const software = [
    { name: 'VisiCalc for IBM PC', families: ['DOS'], years: [1981, 1987], kind: 'Floppy', source: 'visicalc/11', url: 'https://www.pcjs.org/software/pcx86/app/other/visicalc/1981/', note: 'The spreadsheet available when the IBM PC debuted in 1981.' },
    { name: 'WordStar 3.30', families: ['DOS'], years: [1983, 1988], alsoOn: ['pcdos-100'], preferredDisk: 1, kind: 'Floppy', source: 'wordstar', url: 'https://winworldpc.com/product/wordstar/330', note: 'Mount Disk 2 (Program) and run WS from that drive. Disk 1 contains WINSTALL for configuring a working copy.' },
    { name: 'Lotus 1-2-3 Release 1A', families: ['DOS'], years: [1983, 1990], kind: 'Floppy', source: 'lotus-1-2-3/1x', note: 'Mount the 320 KB System disk on a PC DOS 2.00 or later machine, then switch to that drive and run 123.' },
    { name: 'dBASE II 2.4', families: ['DOS'], years: [1983, 1987], alsoOn: ['pcdos-100'], kind: 'Floppy', source: 'dbase/ii', url: 'https://www.pcjs.org/software/pcx86/app/other/dbase2/2.4/', note: 'Mount the Program disk and run DBASE. Press Enter to skip the date prompt. Demo and tutorial disks are included.' },
    { name: 'dBASE III Plus', families: ['DOS'], years: [1986, 1993], kind: 'Floppy', source: 'dbase', note: 'A database and programming environment used by PC businesses.' },
    { name: 'Microsoft FoxPro 2.6 for DOS', families: ['DOS'], years: [1994, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'CD', source: 'foxpro/26-dos', note: 'Copy the CD files to a writable directory on C:, then run FOXPROL.EXE from that directory.' },
    { name: 'Borland Paradox 4.5 for DOS', families: ['DOS'], years: [1993, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'paradox/45-dos', note: 'The DOS edition of Borland’s relational database.' },
    { name: 'Lotus 1-2-3 Release 2', families: ['DOS'], years: [1985, 1994], kind: 'Floppy', source: 'lotus-1-2-3/2x', url: 'https://archive.org/details/Lotus1-2-3Release2', note: 'The 1985 generation of Lotus’s spreadsheet, with five preserved floppy images.' },
    { name: 'WordPerfect 5.1', families: ['DOS'], years: [1989, 1995], kind: 'Floppy', source: 'wordperfect/5x-dos', note: 'A benchmark for keyboard-driven word processing.' },
    { name: 'Microsoft Word 5.5 for DOS', families: ['DOS'], years: [1990, 1995], kind: 'CD', source: 'microsoft-word/55-dos', url: 'https://winworldpc.com/product/microsoft-word/5x-dos', note: 'The CD contains Microsoft’s self-extracting DOS package. Copy it to a writable directory before running it. DOS needs a CD-ROM driver.' },
    { name: 'Borland Turbo Pascal 5.5', families: ['DOS'], years: [1987, 1995], kind: 'Floppy', source: 'turbo-pascal', note: 'An integrated compiler and editor for DOS.' },
    { name: 'Borland Turbo Pascal 7.0', families: ['DOS'], years: [1992, 2000], alsoOn: ['msdos-330'], exhibits: ['msdos-330', 'msdos-622'], kind: 'Floppy', source: 'turbo-pascal/7x', requiresMedia: true, note: 'The DOS Pascal IDE and compiler. Run INSTALL from the first floppy and install to your personal C: drive.' },
    { name: 'Borland Turbo C 2.0', families: ['DOS'], years: [1987, 1994], alsoOn: ['pcdos-200'], kind: 'Floppy', source: 'borland-turbo-c/2x', note: 'Run INSTALL from the Install, Help disk. The IDE requires DOS 2.0 or later and 448 KB of available memory.' },
    { name: 'Borland C++ 3.1', families: ['DOS'], years: [1992, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'CD', source: 'borland-c/31', note: 'The C++ compiler and Turbo Vision editor behind many DOS programs. Stay on the C: prompt and run E:\\BIN\\BC. It needs a writable drive for its swap file.' },
    { name: 'Nantucket Clipper Summer ′87', families: ['DOS'], years: [1987, 1994], exhibits: ['msdos-330', 'msdos-622'], kind: 'Floppy', source: 'clipper/summer87', requiresMedia: true, note: 'An early dBASE compiler for DOS. Use your personal C: drive for source files and compiled programs.' },
    { name: 'CA-Clipper 5.2', families: ['DOS'], years: [1993, 2000], exhibits: ['msdos-622'], kind: 'Floppy', source: 'clipper/52', requiresMedia: true, note: 'The later DOS database development toolkit. Start with disk 1 and install to your personal C: drive.' },
    { name: 'Borland Sidekick 1.56', families: ['DOS'], years: [1984, 1994], kind: 'Floppy', source: 'sidekick/1x', note: 'A resident calculator, calendar, and notepad.' },
    { name: 'XTree 1.06', families: ['DOS'], years: [1985, 1994], kind: 'Floppy', source: 'xtree/106', url: 'https://dosdays.co.uk/topics/Software/file_utilities.php', note: 'An early directory-tree file manager. Run XT.EXE from the mounted disk.' },
    { name: 'Norton Utilities 4.00', families: ['DOS'], years: [1987, 1994], kind: 'Floppy', source: 'norton-utilities/40', url: 'https://www.pcjs.org/software/pcx86/util/norton/4.00/', note: 'Disk and file utilities from the 1987 two-disk standard edition.' },
    { name: 'Norton Commander 2.0', families: ['DOS'], years: [1987, 1994], kind: 'Floppy', source: 'norton-commander/2x', note: 'Two-pane file management for DOS.' },
    { name: 'Norton Commander 5.51', families: ['DOS'], years: [1994, 1998], kind: 'Floppy', source: 'norton-commander/5x', note: 'The late DOS release includes built-in viewers and archive tools.' },
    { name: 'Norton Utilities 8.0', families: ['DOS', 'Windows'], years: [1992, 1994], kind: 'Floppy', source: 'norton-utilities/80', note: 'The DOS and Windows 3.x suite includes Disk Doctor, Speed Disk, and UnErase.' },
    { name: 'Norton Utilities 2001', families: ['Windows', 'Windows NT'], years: [1995, 2000], kind: 'CD', source: 'norton-utilities/for-win-2001', note: 'The standalone maintenance suite includes Disk Doctor, Speed Disk, and WinDoctor.' },
    { name: 'Norton Backup 3.0 for Windows', families: ['Windows'], years: [1992, 1994], kind: 'Floppy', source: 'norton-backup/windows', url: 'https://archive.org/details/norton-backup-win-3.0', note: 'A standalone Windows 3.1 backup and restore utility.' },
    { name: 'Norton Navigator for Windows 95', families: ['Windows'], years: [1995, 1995], kind: 'CD', source: 'norton-navigator', url: 'https://archive.org/details/symantec-norton-navigator-for-windows-95', note: 'Windows 95 shell utilities with virtual desktops and file tools.' },
    { name: 'Norton Commander for Windows 95 and NT', families: ['Windows', 'Windows NT'], years: [1995, 1999], kind: 'Floppy', source: 'norton-commander/windows', url: 'https://archive.org/details/norton_commander_for_windows_95_nt_floppies_english', note: 'The graphical release of the two-pane file manager.' },
    { name: 'Norton Ghost 2001', families: ['Windows', 'Windows NT'], years: [1998, 2000], kind: 'CD', source: 'norton-ghost/2001', url: 'https://archive.org/details/nortonghost_202606', note: 'The standalone disk imaging and cloning utility.' },
    { name: 'QEMM-386 5', families: ['DOS'], years: [1987, 1991], kind: 'Floppy', source: 'qemm/5x', note: 'Quarterdeck’s memory manager for 386 and newer PCs. Install it on your personal C: drive.' },
    { name: 'QEMM-386 6.02', families: ['DOS', 'Windows'], years: [1991, 1994], kind: 'Floppy', source: 'qemm/6x', note: 'Quarterdeck’s expanded memory manager for 386 and newer DOS and Windows 3.x systems.' },
    { name: 'QEMM 97', families: ['DOS', 'Windows'], years: [1994, 1999], kind: 'CD', source: 'qemm/9x', note: 'The final Quarterdeck release includes DOS memory management and Windows 95 integration.' },
    { name: 'The New Print Shop 3.0', families: ['DOS'], years: [1987, 1994], kind: 'Floppy', source: 'the-print-shop/1x-dos', note: 'The 1989 edition makes cards, signs, and banners. Copy the disk contents to C:\\PRINT and run PS.EXE there.' },
    { name: 'Springboard The Newsroom Pro', families: ['DOS'], years: [1987, 1994], kind: 'Floppy', source: 'springboard-the-newsroom/pro-1989', note: 'Create newspaper pages with the 1989 four-disk edition. Run SETUP.EXE from disk 1. Its optional mouse support expects a serial mouse.' },
    { name: 'PKZIP 1.x', families: ['DOS'], years: [1987, 1994], kind: 'Floppy', source: 'pkzip/1x', note: 'An early ZIP archiver for DOS.' },
    { name: 'PKZIP 2.04g', families: ['DOS'], years: [1993, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'pkzip/204g', note: 'Copy PKZ204G.EXE to a writable directory and run it there to unpack PKZIP and PKUNZIP.' },
    { name: 'ARJ 2.41a', families: ['DOS'], years: [1994, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'arj/241a', note: 'Copy ARJ241A.EXE to C: and run it from a writable directory to unpack the archiver.' },
    { name: 'RAR 2.50 for DOS', families: ['DOS'], years: [1994, 2000], exhibits: ['msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'rar/250', note: 'Copy RAR250.EXE to a writable directory and run it there to unpack RAR.' },
    { name: 'XTreeGold 3.01', families: ['DOS'], years: [1993, 2000], alsoOn: ['msdos-330'], exhibits: ['msdos-330', 'msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'xtree-gold/301', note: 'The full DOS directory-tree manager. Start with floppy 1 and install on your personal C: drive.' },
    { name: 'The Norton Editor 2.0', families: ['DOS'], years: [1987, 2000], exhibits: ['msdos-330', 'msdos-622'], requiresMedia: true, kind: 'Floppy', source: 'norton-editor/20', note: 'A DOS text editor from Peter Norton Computing. Open or save documents on a writable drive.' },
    { name: 'Aldus PageMaker 4.0', families: ['Windows'], years: [1990, 1995], kind: 'Floppy', source: 'aldus-pagemaker', url: 'https://archive.org/details/aldus-pagemaker-for-windows-4', note: 'Start Setup from disk 1 in Windows. Use Mount next disk as Setup requests each disk. The printer drivers come on a separate floppy.' },
    { name: 'Microsoft Excel 2.0', families: ['Windows'], years: [1987, 1992], kind: 'Floppy', source: 'microsoft-excel/2x', url: 'https://www.pcjs.org/software/pcx86/app/microsoft/excel/2.0/', note: 'The first Excel for Windows and a showcase for graphical spreadsheets.' },
    { name: 'Micrografx In-A-Vision', families: ['Windows'], years: [1985, 1987], kind: 'Floppy', source: 'in-a-vision/123', note: 'One of the first drawing applications for Windows 1.x.' },
    { name: 'Microsoft Word 2.0c', families: ['Windows'], years: [1992, 1995], kind: 'Floppy', source: 'microsoft-word/2x-windows', note: 'Mount disk 1 in drive A, then run A:\\SETUP.EXE from Program Manager. If Setup repeats a disk prompt, press Enter again with that disk still mounted.' },
    { name: 'Microsoft FoxPro 2.6 for Windows', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], requiresMedia: true, kind: 'Floppy', source: 'foxpro/26-windows', note: 'The 16-bit Windows edition of FoxPro.' },
    { name: 'Microsoft Visual FoxPro 3.0', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], requiresMedia: true, kind: 'CD', source: 'foxpro/visual-3x', note: 'The first Visual FoxPro release, with a 32-bit IDE for Windows 95.' },
    { name: 'Microsoft Visual FoxPro 6.0', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'foxpro/visual-6x', note: 'The Visual Studio 6 generation of the database language and IDE.' },
    { name: 'Borland Paradox 4.5 for Windows', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], requiresMedia: true, kind: 'Floppy', source: 'paradox/45-windows', note: 'The graphical 16-bit Paradox database.' },
    { name: 'Borland Paradox 7', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], requiresMedia: true, kind: 'CD', source: 'paradox/7x', note: 'The 32-bit Paradox release for Windows 95.' },
    { name: 'Corel Paradox 9', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'paradox/9x', note: 'The WordPerfect Office 2000 generation of Paradox.' },
    { name: 'Microsoft Office 4.3', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], kind: 'CD', source: 'microsoft-office/4x', note: 'The 16-bit office suite for Windows 3.1.' },
    { name: 'Microsoft Office 95', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], kind: 'CD', source: 'microsoft-office/95', note: 'Microsoft’s office suite for the transition to 32-bit Windows.' },
    { name: 'Microsoft Office 97 Professional', families: ['Windows', 'Windows NT'], years: [1995, 2000], exhibits: ['win95', 'win98se', 'winnt-40', 'winme', 'win2000'], kind: 'CD', source: 'microsoft-office/97', note: 'The late-1990s suite that introduced the Office Assistant and bundled Access in the Professional edition.' },
    { name: 'Microsoft Office 2000 Professional', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'microsoft-office/2000', note: 'The Professional application CD includes Word, Excel, PowerPoint, and Access.' },
    { name: 'Microsoft Visual Basic 1.0', families: ['Windows'], years: [1990, 1990], exhibits: ['win-30'], kind: 'Floppy', source: 'microsoft-visual-bas/10', requiresMedia: true, note: 'The first Visual Basic release, for Windows 3.0.' },
    { name: 'Microsoft Visual Basic 3.0', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], kind: 'CD', source: 'microsoft-visual-bas/30', url: 'https://archive.org/details/ms-vbpro-30', note: 'Mount the Professional Edition CD and run SETUP\\DISK1\\SETUP.EXE from Windows.' },
    { name: 'Microsoft Visual Basic 4.0', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], kind: 'CD', source: 'microsoft-visual-bas/40', requiresMedia: true, note: 'Use the 32-bit Professional Edition setup on Windows 95.' },
    { name: 'Microsoft Visual Basic 6.0', families: ['Windows', 'Windows NT'], years: [1996, 2000], exhibits: ['win98se', 'winme', 'winnt-40', 'win2000'], kind: 'CD', source: 'microsoft-visual-bas/60', requiresMedia: true, note: 'The final classic Visual Basic IDE. Windows NT 4.0 requires Service Pack 3 or later.' },
    { name: 'Microsoft Visual Studio 97', families: ['Windows', 'Windows NT'], years: [1995, 1996], exhibits: ['win95', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'microsoft-visual-studio/97', note: 'The first Visual Studio. The first CD has Visual Basic 5.0 and Visual FoxPro 5.0, the second Visual InterDev and Visual J++ 1.1, and the third Visual C++ 5.0. Run SETUP.EXE from the one you want.' },
    { name: 'Microsoft Visual Studio 6.0', families: ['Windows', 'Windows NT'], years: [1996, 2000], exhibits: ['win98se', 'winme', 'winnt-40', 'win2000'], requiresMedia: true, kind: 'CD', source: 'microsoft-visual-studio/60', note: 'Visual C++ 6.0 and the rest of the 1998 suite. Run SETUP.EXE from the first CD and choose a custom installation, since the full suite needs more space than some exhibits have.' },
    { name: 'Borland Delphi 1.0', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], kind: 'CD', source: 'delphi/1x', note: 'Borland’s 16-bit Object Pascal IDE for Windows 3.1.' },
    { name: 'Borland Delphi 2.0', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], kind: 'CD', source: 'delphi/2x', requiresMedia: true, note: 'Borland’s 32-bit Object Pascal IDE for Windows 95.' },
    { name: 'Borland Delphi 5', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'delphi/5x', note: 'The 1999 release of Borland’s visual Object Pascal environment. Run INSTALL.EXE from the CD.' },
    { name: 'Borland C++ 5.02', families: ['Windows', 'Windows NT'], years: [1995, 1996], exhibits: ['win95', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'borland-c/50', note: 'Borland’s last classic C++ suite, for DOS, 16-bit, and 32-bit Windows programs. Run SETUP.EXE from the CD.' },
    { name: 'Borland C++Builder 1.0', families: ['Windows', 'Windows NT'], years: [1995, 1996], exhibits: ['win95', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'borland-c-builder/1x', note: 'Delphi’s form designer and components for C++. Run the setup program from the CD.' },
    { name: 'Borland C++Builder 5', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'borland-c-builder/5x', note: 'Visual C++ development for the late Windows 9x era. Run INSTALL.EXE from the CD.' },
    { name: 'Borland Delphi 6', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], kind: 'CD', source: 'delphi/6x', requiresMedia: true, note: 'The 2001 edition supports Windows 98 Second Edition, Windows Me, and Windows 2000.' },
    { name: 'Sun Java Development Kit 1.0.2', families: ['Windows', 'Windows NT'], years: [1995, 1996], exhibits: ['win95', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'sun-jdk/102-win', note: 'Copy the CD contents to C:\\JAVA. Use BIN\\JAVAC.EXE to compile Java source and BIN\\JAVA.EXE to run it.' },
    { name: 'Sun Java 2 SDK 1.3.1', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'sun-jdk/131-win', note: 'Run J2SDK131.EXE from the CD. The SDK includes the javac compiler and the Java 2 runtime.' },
    { name: 'IBM Java 1.1.8 Toolkit', families: ['OS/2'], years: [1994, 1996], exhibits: ['os2-warp3', 'os2-warp4'], requiresMedia: true, kind: 'CD', source: 'ibm-java/118-os2', note: 'Copy JAVA118.ZIP to a writable drive and extract it with an OS/2 archive utility. The original package includes the toolkit and runtime.' },
    { name: 'Symantec Visual Café for Java 2.0', families: ['Windows', 'Windows NT'], years: [1995, 1996], exhibits: ['win95', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'visual-cafe/2x', note: 'Symantec’s visual Java development environment for Windows 95 and NT 4.0.' },
    { name: 'Borland JBuilder 2 Standard', families: ['Windows', 'Windows NT'], years: [1995, 1999], exhibits: ['win95', 'win98se', 'winnt-40'], requiresMedia: true, kind: 'CD', source: 'jbuilder/2x', note: 'The period Java IDE with a form designer and debugger.' },
    { name: 'Microsoft FrontPage 97', families: ['Windows', 'Windows NT'], years: [1995, 2000], kind: 'CD', source: 'microsoft-frontpage/97-v2', note: 'A visual editor for early websites.' },
    { name: 'Microsoft SQL Server 2000 Personal Edition', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'microsoft-sql-server/2000-personal', note: 'The workstation edition of SQL Server 2000. Run Setup from the CD, keep the server on the guest network, and use your own license.' },
    { name: 'WinZip 6', families: ['Windows'], years: [1992, 1995], kind: 'Floppy', source: 'winzip/6x', url: 'https://oldos.org/downloads/win3x/', note: 'Run WINZIP60.EXE from the mounted floppy in Windows to install the 16-bit shareware edition.' },
    { name: 'Microsoft Encarta ’95', families: ['Windows'], years: [1992, 1995], kind: 'CD', source: 'encarta/1995', url: 'https://archive.org/details/microsoft-encarta-95', note: 'A multimedia encyclopedia on CD-ROM.' },
    { name: 'Netscape Navigator', families: ['Windows', 'Windows NT'], years: [1994, 2000], kind: 'CD', source: 'netscape-navigator', url: 'https://netscape.retropc.se/', note: 'Copy N16E304.EXE from the CD to a writable directory and run it there to start the 16-bit Navigator 3.04 installer.' },
    { name: 'Adobe Photoshop 5.x', families: ['Windows', 'Windows NT'], years: [1998, 2000], kind: 'CD', source: 'ad-ps/5x', note: 'Image editing from the late-1990s desktop.' },
    { name: 'Macromedia Flash 4', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], requiresMedia: true, kind: 'CD', source: 'flash/4x', note: 'Author vector animations on Windows 95.' },
    { name: 'Macromedia Flash 5', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'flash/5x', note: 'Create interactive animations with the first version branded with ActionScript.' },
    { name: 'Macromedia Director 8', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'director/8x', note: 'Author interactive multimedia with Director and Lingo. Run SETUP.EXE from the mounted CD.' },
    { name: 'Macromedia Dreamweaver 2', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], requiresMedia: true, kind: 'CD', source: 'dreamweaver/2x', note: 'A visual web authoring tool for Windows 95.' },
    { name: 'Macromedia Dreamweaver 4', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'dreamweaver/4x', note: 'Visual web authoring and source editing for the late Windows 9x era.' },
    { name: 'CorelDRAW 3', families: ['Windows'], years: [1992, 1992], exhibits: ['win-31'], requiresMedia: true, kind: 'CD', source: 'coreldraw/3x', note: 'Vector drawing for 16-bit Windows.' },
    { name: 'CorelDRAW 6', families: ['Windows'], years: [1995, 1995], exhibits: ['win95'], requiresMedia: true, kind: 'CD', source: 'coreldraw/6x', note: 'The first 32-bit CorelDRAW release for Windows 95.' },
    { name: 'CorelDRAW 10', families: ['Windows', 'Windows NT'], years: [1999, 2000], exhibits: ['win98se', 'winme', 'win2000'], requiresMedia: true, kind: 'CD', source: 'coreldraw/10x', note: 'Mount the program CD for the vector graphics suite.' },
    { name: 'Lotus SmartSuite for OS/2', families: ['OS/2'], years: [1994, 2001], kind: 'CD', source: 'lotus-smartsuite', note: 'An office suite with a native OS/2 release.' },
    { name: 'WordPerfect 5.2 for OS/2', families: ['OS/2'], years: [1994, 1996], kind: 'CD', source: 'wordperfect/5x-os-2', note: 'Mount the CD, switch to D: at an OS/2 command prompt, and run USINSTAL.CMD. For the UK or Central European edition, use UKINSTAL.CMD or CEINSTAL.CMD.' },
    { name: 'IBM Works', families: ['OS/2'], years: [1994, 1996], kind: 'CD', source: 'os-2-3x/os-2-30', note: 'Productivity tools from the Warp BonusPak.' },
    { name: 'GeoWrite and GeoDraw', families: ['Other'], years: [1993, 1993], kind: 'Floppy', source: 'geoworks', bundledWith: 'geos', note: 'These applications come with GeoWorks Ensemble. Use the installation floppies to reinstall them.' },
];

export const releaseYear = item => item.gameYear ?? item.years[0];

export function softwareFor(exhibit, titles = software, network) {
    return titles.filter(item => item.families.includes(exhibit.family)
        && (!item.requiresNetwork || item.requiresNetwork === network)
        && (!item.exhibits || item.exhibits.includes(exhibit.id))
        && (item.alsoOn?.includes(exhibit.id) || (exhibit.year >= item.years[0] && exhibit.year <= item.years[1])));
}

export function collectLibraryMedia(media, titles) {
    const library = [...(media.library || [])];
    for (const { source, bundledWith } of titles) {
        if (!bundledWith || library.some(disk => disk.software === source)) continue;
        for (const disk of media[bundledWith] || []) {
            if (disk.drive === 'fda' || disk.drive === 'fdb' || disk.drive === 'cdrom') {
                library.push({ ...disk, software: source });
            }
        }
    }
    return library;
}

export function compatibleLibraryMedia(entries, drives) {
    return entries.filter(entry => drives.includes(entry.drive));
}

export function visibleSoftwareTitles(titles, library) {
    const available = new Set(library.map(entry => entry.software));
    return titles.filter(title => !title.requiresMedia || available.has(title.source));
}
