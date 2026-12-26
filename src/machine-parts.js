// Text for the exploded views. Positions come from machine-parts.json, which scripts/exploded/render.py writes.

const common = {
    cover: ['Cover', 'Painted sheet steel. Besides protecting the parts, it closes a metal box around them that keeps radio interference in.'],
    slots: ['ISA slots', 'The expansion bus IBM introduced with the PC and widened to 16 bits for the AT. Cards for displays, disks, and networks from many makers all fit the same slot.'],
    keyboard: ['Keyboard port', 'A round five-pin socket. The keyboard has its own small processor and sends a code for every key pressed and released.'],
    cpu: ['Processor', 'It runs every instruction of the operating system and your programs.'],
    fpu: ['Math coprocessor socket', 'An optional second chip for decimal arithmetic. Spreadsheets and CAD ran many times faster with one; most owners left the socket empty.'],
    rom: ['BIOS ROM', 'The first program the processor runs. It tests the machine, finds the disks, and loads the operating system. Its contents survive without power.'],
    support: ['Chipset', 'It connects the processor to the memory and the expansion slots, and does jobs that once took dozens of separate chips.'],
    ram: ['Memory', 'Working space for the operating system, programs, and open files. It is erased when the power goes off.'],
    cache: ['Cache memory', 'A small amount of fast static memory. It keeps copies of recently used data so the processor waits less often for the main memory.'],
    battery: ['Clock battery', 'It keeps the date, time, and setup options while the PC is off. A flat one makes the machine forget which disks it has.'],
    ports: ['Rear connectors', 'Sockets for a printer, a modem, the mouse, and other devices, built into the main board instead of added on cards.'],
    video: ['Video chip', 'The display adapter is built into the main board, which leaves an expansion slot free.'],
    'display-card': ['Display card', 'It holds the picture in its own memory and turns it into a signal for the monitor many times a second.'],
    'floppy-card': ['Floppy controller card', 'It turns the processor’s requests into signals that spin the drive, move the head, and read the magnetic track.'],
    'disk-card': ['Disk controller card', 'It links the drives to the expansion bus. Wide ribbon cables run from here to the drives.'],
    'sound-card': ['Sound card', 'It plays recorded sound and synthesized music. Without one, a PC could only beep through its small speaker.'],
    'network-card': ['Network card', 'It connects the PC to a local network to share files and printers.'],
    psu: ['Power supply', 'It turns mains power into the low steady voltages the electronics need, 5 and 12 volts, and its fan cools the whole case.'],
    'floppy-525': ['5¼-inch floppy drive', 'It spins a flexible magnetic disk at 300 or 360 turns a minute while the head moves from track to track.'],
    floppy: ['3½-inch floppy drive', 'It reads disks in a rigid shell with a sliding metal shutter. A high-density disk holds 1.44 MB.'],
    'hard-disk': ['Hard disk', 'Rigid magnetic platters spin in a sealed case while the heads float just above them. It keeps the system and your files.'],
    'cd-drive': ['CD-ROM drive', 'A laser reads up to 650 MB from one disc, as much as about 450 floppies.'],
    agp: ['AGP slot', 'A faster slot for the display card only. It gives graphics a direct path to main memory, so it does not compete with the PCI cards.'],
    riser: ['Riser board', 'It stands in the main board and holds the cards sideways, which lets the case stay low.'],
};

const pciSlots = ['PCI and ISA slots', 'White PCI slots move data far faster and set up their cards automatically. The long black ISA slots remain for older cards.'];
const vlbSlots = ['ISA and VESA Local Bus slots', 'The brown extension behind two of the slots connects straight to the 486’s own bus. It makes display and disk cards much faster than ISA alone.'];
const mcaSlots = ['Micro Channel slots', 'IBM’s replacement for ISA. Cards are set up by software instead of switches, but old cards do not fit and other makers had to pay for a license.'];
const ps2Ports = ['Rear connectors', 'The PS/2 line introduced the small round keyboard and mouse sockets and the 15-pin VGA socket. PCs kept both for decades.'];
const ps2Keyboard = ['Keyboard and mouse ports', 'Small six-pin sockets that arrived with IBM’s PS/2 and took its name.'];
const dramChips = ['Memory chips', 'Memory comes as rows of separate chips. Each row has nine: eight for the bits of a byte and one for parity, which catches errors.'];
const vga = ['VGA chip', 'IBM introduced VGA with this family in 1987: 640 × 480 in 16 colors, or 320 × 200 in 256. It became the baseline for every PC.'];
const ideCard = ['Drive and port card', 'One card carries the floppy and hard disk connections with the printer and serial ports. IDE disks have their controller on the drive itself, so the card stays simple.'];
const pentium = (speed, extra = '') => [`Pentium ${speed} MHz`, `It has two pipelines, so it can finish two simple instructions per clock tick, and a 64-bit path to memory.${extra}`];
const slot1 = ['BX chipset', 'Intel’s 440BX links the processor, memory, AGP, and PCI. It runs the memory at 100 MHz.'];
const mwave = ['Mwave sound and modem card', 'A signal processor that IBM programmed to be both the sound card and the modem.'];
const cartridge = (name, text) => [name, `${text} The processor and its cache chips come in a cartridge that stands on edge in a slot, with a heat sink and fan.`];
const dimm = ['Memory modules', 'SDRAM on 168-pin modules. It works in step with the memory bus, and one module is enough to start the PC.'];
const simm72 = ['Memory modules', '72-pin modules that plug in at an angle and snap upright. Chips that once filled a board fit on a strip.'];

const machines = {
    'pcdos-100': {
        intro: 'IBM built the PC from parts anyone could buy and published how it worked. That made expansion cards, and soon whole copies, possible.',
        parts: {
            cpu: ['Intel 8088, 4.77 MHz', 'It works with 16 bits inside but moves 8 at a time, which let IBM use cheaper support chips.'],
            slots: ['Five expansion slots', 'Even the display and the floppy drives need a card. The open design of this 8-bit slot is a large part of why the PC won.'],
            ram: ['Memory chips', 'The board holds 16 to 64 KB in rows of nine chips. The ninth chip in each row checks the other eight for errors.'],
            rom: ['BIOS and BASIC ROM', 'Besides the start-up code, these chips hold BASIC. A PC with no disk starts straight into it.'],
            support: ['Support chips', 'Separate Intel chips handle timing, interrupts, and moving data without the processor. A later chipset combines them all.'],
            cassette: ['Cassette port', 'The first PC could save programs on an ordinary tape recorder. The XT dropped the socket.'],
            'display-card': ['Monochrome display and printer card', 'Sharp green text, 80 columns by 25 lines, and no graphics. It also has the printer port.'],
            'floppy-525': ['Full-height floppy drives', 'Each single-sided disk holds 160 KB under PC DOS 1.00. There is no hard disk: DOS in one drive, your files in the other.'],
            psu: ['Power supply, 63.5 watts', 'Enough for the floppies and a few cards, but too weak for a hard disk. The big red switch is on the side.'],
        },
    },
    'pcdos-200': {
        intro: 'The XT looks like the PC from outside. Inside it has three more slots, a stronger power supply, and a hard disk as part of the package.',
        parts: {
            cpu: ['Intel 8088, 4.77 MHz', 'The same processor as the first PC. The XT gained room to grow, not speed.'],
            slots: ['Eight expansion slots', 'Three more than the PC, set closer together. This spacing is still used in desktop PCs.'],
            ram: ['Memory chips', 'Rows of 64-kilobit chips take the board to 256 KB. Cards take it to 640 KB, the most DOS programs can use directly.'],
            support: ['Support chips', 'Separate Intel chips handle timing, interrupts, and moving data without the processor.'],
            rom: ['BIOS and BASIC ROM', 'The BIOS now looks for extra code on cards. That is how the hard disk controller teaches the PC to start from its disk.'],
            'disk-card': ['Hard disk controller', 'It moves the heads, encodes the data, and carries its own ROM with the code to start from the hard disk.'],
            'display-card': ['Monochrome display and printer card', 'Sharp green text, 80 columns by 25 lines, with a printer port on the same card.'],
            'hard-disk': ['10 MB hard disk', 'As much as nearly thirty floppies. DOS 2.0 added folders because so many files needed sorting.'],
            'floppy-525': ['5¼-inch floppy drive', 'DOS 2.0 fits 360 KB on a double-sided disk by using nine sectors per track instead of eight.'],
            psu: ['Power supply, 130 watts', 'Twice the power of the first PC, to run the hard disk and more cards.'],
        },
    },
    'msdos-4-beta': {
        intro: 'Compaq’s first computer was a PC you could carry, at about 28 pounds. It ran the same software as IBM’s because Compaq wrote a compatible BIOS from scratch.',
        parts: {
            cpu: ['Intel 8088, 4.77 MHz', 'The same processor and speed as the IBM PC, so programs and games behave the same.'],
            rom: ['Compaq BIOS', 'Compaq’s engineers wrote it without copying IBM’s code. It opened the way for the whole PC-compatible industry.'],
            ram: ['Memory chips', 'Compaq sold it with 128 KB, and it takes up to 640 KB.'],
            support: ['Support chips', 'The same Intel parts IBM chose, doing the same jobs at the same addresses, so software can’t tell the difference.'],
            slots: ['ISA slots', 'Ordinary IBM PC cards fit. That was unusual for a portable.'],
            'display-card': ['Display card', 'It combines IBM’s two display standards: sharp text like the monochrome card and graphics like the color card.'],
            'picture-tube': ['9-inch picture tube', 'An electron beam draws the picture on green phosphor. The tube and its high voltage circuits are a good part of the weight.'],
            'floppy-525': ['5¼-inch floppy drives', 'Each disk holds 360 KB. They stand upright beside the screen to save width.'],
            psu: ['Power supply', 'It runs the computer and the screen from the wall. There is no battery: “portable” meant you could move it.'],
            cover: ['Case and handle', 'The case is shaped like a portable sewing machine. The keyboard clips over the front as a lid.'],
        },
    },
    gem: {
        intro: 'Amstrad made a PC compatible for far less than IBM. It put most of the electronics on one board and the power supply in the monitor.',
        parts: {
            cpu: ['Intel 8086, 8 MHz', 'It moves 16 bits at a time and has a faster clock, so it runs about twice as fast as IBM’s PC or better.'],
            support: ['Amstrad gate array', 'A custom chip that takes the place of dozens of standard ones. Fewer parts made the low price possible.'],
            video: ['Video circuit', 'It adds a 640 × 200 mode in 16 colors to IBM’s color graphics. GEM uses it for its desktop.'],
            slots: ['Three expansion slots', 'Full-size 8-bit slots under a lift-off panel, so adding a card takes no tools.'],
            ram: ['512 KB of memory', 'It is soldered to the board, with sockets to reach 640 KB.'],
            ports: ['Rear connectors', 'Printer, serial, mouse, and power from the monitor. On an IBM PC, most of these needed cards.'],
            'network-card': ['Expansion card', 'A typical add-on of the time, such as a modem, a network adapter, or a hard disk on a card.'],
            'floppy-525': ['Two 360 KB floppy drives', 'GEM came on several floppies. The model without a hard disk swaps them as it runs.'],
            cover: ['Plastic case', 'There is no power supply or fan in this case. Both were left out because the monitor supplies the power.'],
        },
    },
    'win-101': {
        intro: 'The AT was IBM’s step up to 16 bits. Its slot, keyboard connector, and board size became the “AT compatible” standard for the next decade.',
        parts: {
            cpu: ['Intel 80286, 6 or 8 MHz', 'It reaches 16 MB of memory in protected mode, but DOS and Windows 1.0 use it as a faster 8086.'],
            slots: ['8-bit and 16-bit slots', 'IBM added a second connector behind the first. Old cards still fit, and new ones move twice as much at once.'],
            ram: ['Memory chips', 'IBM stacked chips in pairs to fit 512 KB on the board.'],
            support: ['Keyboard controller', 'A small processor of its own. It also switches the 286 between its two modes, a trick PCs kept for decades.'],
            battery: ['Clock and setup memory', 'The AT was the first IBM PC to keep the date and its settings while off. Earlier ones asked for the time at every start.'],
            'display-card': ['EGA card', 'IBM’s Enhanced Graphics Adapter shows 640 × 350 in 16 colors. Windows 1.0 supported it.'],
            'disk-card': ['Hard disk and floppy card', 'One 16-bit card now runs both kinds of drive.'],
            'floppy-525': ['1.2 MB floppy drive', 'High-density disks hold more than three times as much as the PC’s. It reads the old disks too.'],
            'hard-disk': ['20 MB hard disk', 'Twice the XT’s capacity and quicker to move its heads.'],
            psu: ['Power supply, 192 watts', 'Its connectors became the standard that other makers’ boards and cases followed.'],
        },
    },
    'win-203': {
        intro: 'With the PS/2, IBM tried to take back the PC. It opens without tools and the drives plug straight into boards instead of cables, but the new slots shut out older cards.',
        parts: {
            cpu: ['Intel 80286, 10 MHz', 'The same family as the AT’s processor at a higher clock.'],
            slots: mcaSlots, ports: ps2Ports, keyboard: ps2Keyboard, video: vga,
            support: ['IBM’s own chips', 'IBM designed these metal-topped chips itself, which made the machine compact and hard to copy.'],
            ram: ['Memory modules', 'Memory comes on small plug-in boards rather than as loose chips.'],
            'network-card': ['Token Ring card', 'IBM’s office network. Computers pass a token around a ring, and only its holder may send.'],
            floppy: ['3½-inch floppy drive', 'The PS/2 made this size standard on PCs. A disk holds 1.44 MB and fits a shirt pocket.'],
            'hard-disk': ['20 MB hard disk', 'It plugs into a small connecting board, with no ribbon cable.'],
        },
    },
    'msdos-330': {
        intro: 'In September 1986 Compaq sold the first PC with Intel’s 386, months before IBM. From then on, IBM no longer decided what came next.',
        parts: {
            cpu: ['Intel 80386, 16 MHz', 'The first 32-bit PC processor. It can run several DOS programs side by side in virtual machines, which Windows later used.'],
            slots: ['ISA slots', 'The slots stay at the AT’s speed so existing cards work, while memory gets its own faster path.'],
            'ram-card': ['32-bit memory board', 'Memory sits on a board with a private 32-bit slot. Behind the slower ISA slots it would hold back the 386.'],
            fpu: ['Math coprocessor socket', 'The 387 was not ready when this machine launched, so Compaq provided for the older 287.'],
            support: ['Support chips', 'The same functions as in the IBM AT, at the same addresses, so DOS runs unchanged.'],
            'display-card': ['EGA card', 'Text and graphics in 16 colors at up to 640 × 350.'],
            'disk-card': ['Hard disk and floppy card', 'One card runs the drives.'],
            'hard-disk': ['Hard disk', 'MS-DOS 3.30 limits each partition to 32 MB, but it can now split a larger disk into several drive letters.'],
            'floppy-525': ['1.2 MB floppy drive', 'High-density 5¼-inch disks, as on the AT.'],
        },
    },
    'os2-debugger': {
        intro: 'The first 386 PS/2 stands on the floor, with room for big disks and eight cards. IBM aimed it at offices and at developers of OS/2.',
        parts: {
            cpu: ['Intel 386, 16 or 20 MHz', 'OS/2 1.0 was written for the 286 and leaves the chip’s 32-bit side unused.'],
            slots: ['Eight Micro Channel slots', 'Some are 16-bit and some 32-bit. Cards are set up by software from a reference disk, without switches.'],
            ports: ps2Ports, keyboard: ps2Keyboard, video: vga,
            support: ['IBM’s own chips', 'They manage memory, transfers, and the Micro Channel.'],
            ram: ['Memory board connectors', 'Memory boards plug into the main board here, on the 32-bit path to the processor.'],
            'ram-card': ['Memory expansion card', 'OS/2 needed far more memory than DOS. Developers filled slots with cards like this.'],
            'disk-card': ['ESDI disk controller', 'ESDI moves part of the electronics onto the drive, which allows faster and larger disks.'],
            'hard-disk': ['Full-height hard disk', 'A 5¼-inch drive as tall as the XT’s, now with 70 MB or more.'],
            psu: ['Power supply, 225 watts', 'Sized for a tower full of cards and two large disks.'],
        },
    },
    'win-30': {
        intro: 'The 386SX brought 386 software to cheaper PCs. Windows 3.0 could use its special mode for running DOS programs side by side.',
        parts: {
            cpu: ['Intel 386SX, 16 MHz', 'A 386 inside with a 16-bit path outside. It runs the same programs on a simpler, cheaper board.'],
            slots: ['ISA slots', 'With the display and ports already on the board, a few slots are enough.'],
            video: ['VGA circuit', 'Windows 3.0 at 640 × 480 in 16 colors, with no display card.'],
            ram: ['Memory chips', 'Windows 3.0 needs 2 MB for its 386 mode, twice what many DOS PCs had.'],
            'sound-card': ['Modem card', 'It sends data over the telephone line at a few kilobits a second.'],
            'hard-disk': ['Hard disk', 'Windows 3.0 takes several megabytes, so a hard disk was now a necessity.'],
        },
    },
    'os2-13': {
        intro: 'The Model 70 packs a fast 386 into the PS/2 desktop case. There is hardly a cable inside: drives and cards plug into boards.',
        parts: {
            cpu: ['Intel 386DX', 'The full 32-bit version. The Model 70 came at 16, 20, and 25 MHz.'],
            slots: ['Three Micro Channel slots', 'Two are 32-bit and one is 16-bit with an extra connector for high-resolution display cards.'],
            cache: ['Cache controller', 'The 25 MHz model has an Intel 82385 with 64 KB of fast memory, so the processor seldom waits.'],
            ports: ps2Ports, keyboard: ps2Keyboard, video: vga, ram: simm72,
            support: ['IBM’s own chips', 'They manage memory, transfers, and the Micro Channel.'],
            'network-card': ['Token Ring card', 'OS/2 1.30 was popular in banks and offices, linked by IBM networks like this.'],
            'hard-disk': ['Hard disk', 'Its controller is on the drive, which plugs straight into a connecting board.'],
        },
    },
    'win-31': {
        intro: 'Gateway sold by phone and mail, in boxes with cow spots. A 486DX2 with local bus graphics was the PC to have for Windows 3.1.',
        parts: {
            cpu: ['Intel 486DX2, 66 MHz', 'It runs at twice the speed of the board around it. The math coprocessor and 8 KB of cache are now inside the chip.'],
            slots: vlbSlots, ram: simm72,
            'display-card': ['Local bus display card', 'It has circuits that draw windows and lines by themselves, so Windows scrolls smoothly.'],
            'disk-card': ['Local bus disk card', 'It connects the IDE disk directly to the 486’s bus.'],
            'sound-card': ['Modem card', 'Bulletin boards and online services were reached over the phone.'],
            floppy: ['3½-inch floppy drive', 'Windows 3.1 came on six of these 1.44 MB disks.'],
        },
    },
    geos: {
        intro: 'Packard Bell sold low-cost PCs in department stores. GeoWorks Ensemble gave this kind of modest 386 a quick graphical desktop.',
        parts: {
            cpu: ['386SX, 25 MHz', 'Slow for Windows. GeoWorks was written largely in assembly language and runs well on it.'],
            video: ['SVGA chip', 'More colors and resolution than VGA, built into the main board.'],
            riser: ['Riser board', 'It stands in the main board and holds the cards sideways, which lets the case stay slim.'],
            ram: ['Memory modules', '30-pin modules. A 386SX moves 16 bits at a time, so 8-bit modules are fitted in pairs.'],
            'sound-card': ['Modem card', 'GeoWorks came with software for America Online.'],
        },
    },
    'winnt-31': {
        intro: 'A PC built as a server, with several disks, memory that checks for errors, and room for a second processor. Windows NT was designed to use both.',
        parts: {
            cpu: ['Processor board', 'The processor and its cache sit on a removable board, so an owner can move from a 486 to a Pentium or add a second one.'],
            slots: ['EISA slots', 'A 32-bit version of ISA from Compaq and eight other makers, in answer to IBM’s Micro Channel. Old ISA cards still fit.'],
            ram: ['Memory modules', 'Servers cache files for many users, so there are sockets for far more memory than a desktop PC.'],
            'disk-card': ['SMART array controller', 'It spreads data over several disks. If one fails, the server keeps running.'],
            'hard-disk': ['SCSI hard disks', 'Several drives share one cable, and the controller can keep them all busy at once.'],
            'network-card': ['Network card', 'A bus-master card that moves data to memory by itself and leaves the processor for other work.'],
            psu: ['Power supply', 'Larger than a desktop’s, for many drives running day and night.'],
        },
    },
    'chicago-58s': {
        intro: 'A 486DX2 desktop of the kind Microsoft’s testers used for early builds of “Chicago”, the project that became Windows 95.',
        parts: {
            cpu: ['Intel 486DX2, 66 MHz', 'The core runs at twice the speed of the board. The math coprocessor and 8 KB of cache are inside the chip.'],
            slots: vlbSlots, ram: simm72, 'disk-card': ideCard,
            'display-card': ['Local bus display card', 'It draws windows and lines by itself. Chicago’s new desktop relied on such cards to feel quick.'],
            'cd-drive': ['Double-speed CD-ROM drive', 'It reads 300 KB a second. One disc replaced a stack of installation floppies.'],
        },
    },
    '386bsd-10': {
        intro: 'A clone put together from parts, the usual home of a free Unix. 386BSD brought the Berkeley system to PCs, and FreeBSD and NetBSD grew out of it.',
        parts: {
            cpu: ['386DX, 33 MHz', 'Its memory management keeps programs apart and lends them disk space as memory. Unix needs both.'],
            ram: ['Memory modules', '30-pin modules, four to a set because each supplies 8 of the 386’s 32 bits.'],
            slots: ['ISA slots', 'The builder adds display, disk, and network cards, setting jumpers so that no two clash.'],
            'display-card': ['VGA card', 'A Tseng ET4000 or similar. Free systems supported it early because its design was documented.'],
            'disk-card': ideCard,
            'network-card': ['Ethernet card', '10 megabits a second over thin coaxial cable or twisted pair.'],
            fpu: ['387 math coprocessor', 'Optional, but useful: without it, Unix has to imitate the chip in software.'],
            cover: ['Case cover', 'It rarely stayed on for long. Swapping parts was half the hobby.'],
        },
    },
    'msdos-622': {
        intro: 'Monitor, speakers, floppy, CD-ROM, and PC in one case. Take it out of the box, plug it in, and start.',
        parts: {
            cpu: ['Intel 486SX2, 66 MHz', 'A 486 without the math coprocessor, running at twice the board’s speed. Games of the time rarely missed it.'],
            slots: ['Two ISA slots', 'Little room to expand, since the main parts are already built in.'],
            ram: simm72,
            'picture-tube': ['Color picture tube', 'Three electron beams strike red, green, and blue phosphor through a fine metal mask.'],
            speaker: ['Built-in speakers', 'One on each side of the drives, for games and CDs.'],
            'sound-card': ['Modem card', 'It reached online services over the telephone line.'],
            'cd-drive': ['CD-ROM drive', 'The start of the multimedia years: encyclopedias and games with video, on one disc.'],
            psu: ['Power supply', 'It feeds the computer and the picture tube. The tube’s circuits can hold a dangerous charge even when unplugged.'],
            cover: ['Rear shell', 'It wraps the picture tube, like the back of a television.'],
        },
    },
    'os2-warp3': {
        intro: 'IBM’s Aptiva was a PC for the home, and some came with OS/2 Warp beside Windows. IBM hoped to win living rooms with both.',
        parts: {
            cpu: ['Intel 486DX2, 66 MHz', 'Warp uses its 32-bit mode fully and runs DOS, Windows, and OS/2 programs at the same time.'],
            slots: vlbSlots, ram: ['Memory modules', 'IBM said Warp would run in 4 MB. It is much happier with 8 or 16.'],
            'sound-card': mwave,
            'display-card': ['Local bus display card', 'It draws windows by itself, which suits Warp’s object-based desktop.'],
        },
    },
    win95: {
        intro: 'A Pentium with PCI slots and a CD-ROM drive, the kind of PC Windows 95 was made for. Plug and Play meant that cards set themselves up.',
        parts: {
            cpu: pentium(133), slots: pciSlots, ram: simm72,
            support: ['Intel Triton chipset', 'It connects the Pentium to memory and PCI, and can move disk data without the processor.'],
            'display-card': ['PCI display card', 'It speeds up windows and can stretch video to fill the screen.'],
            'sound-card': ['Sound Blaster card', 'The standard every DOS game expected. Its connectors also take a joystick.'],
        },
    },
    'os2-warp4': {
        intro: 'IBM split this Aptiva in two. The disc drives and power button sit in a console under the monitor, and the tower can hide under the desk.',
        parts: {
            cpu: pentium(166, ' Warp 4 also used it to understand spoken commands.'), slots: pciSlots, ram: simm72, 'sound-card': mwave,
            console: ['Media console', 'It holds the CD-ROM and floppy drives within reach. A long cable joins it to the tower.'],
            'display-card': ['Display circuit', 'Shown as a card here. Aptivas of this series could use built-in video or a card.'],
            cover: ['Black tower', 'Almost every PC was beige. IBM’s black Aptiva was meant to be seen in a living room.'],
        },
    },
    'winnt-40': {
        intro: 'A business PC with a workstation’s processor. The Pentium Pro was made for 32-bit software, and Windows NT 4.0 was exactly that.',
        parts: {
            cpu: ['Pentium Pro, 200 MHz', 'The large package holds two chips: the processor and its cache. It reorders instructions to avoid waiting, as today’s processors do.'],
            support: ['Intel 440FX chipset', 'It links the Pentium Pro to memory and PCI.'],
            riser: ['Riser board', 'It holds PCI and ISA cards sideways above the main board, which keeps the case low.'],
            ports: ['Rear connectors', 'Network, video, USB, printer, and serial ports are all on the main board. Offices rarely needed to add a card.'],
            ram: ['Memory modules', 'Wide modules for the 64-bit memory bus. NT 4.0 was comfortable with 32 MB or more.'],
            'network-card': ['Network card', 'An extra card, for example to join a second network.'],
        },
    },
    'redhat-42': {
        intro: 'An assembled Pentium, often last year’s Windows PC given a second life. Red Hat Linux turned such machines into web servers and Unix workstations.',
        parts: {
            cpu: pentium(90), slots: pciSlots, ram: simm72,
            'display-card': ['PCI display card', 'Linux needed the exact chip and monitor timings to start its graphical desktop. A wrong value could harm the monitor.'],
            'network-card': ['Ethernet card', 'A 3Com EtherLink III, one of the best supported cards in Linux.'],
            'cd-drive': ['CD-ROM drive', 'Red Hat came on a disc from a shop or bundled with a book. Downloading it over a modem took days.'],
        },
    },
    'solaris-26': {
        intro: 'This is no PC. Sun designed the processor, the slots, and the operating system itself, for engineers who worked with Unix all day.',
        parts: {
            cpu: ['UltraSPARC processor', 'Sun’s own 64-bit design, with instructions for images and video. It runs under the large heat sink.'],
            sbus: ['SBus slots', 'Sun’s own expansion bus. Cards lie flat above the board, which keeps the case low.'],
            'display-card': ['SBus graphics card', 'It drives a large, sharp monitor at 1152 × 900 when most PCs showed 800 × 600.'],
            support: ['System controllers', 'Sun’s chips connect the processor, memory, and SBus through a switch instead of one shared bus.'],
            cache: ['Second-level cache', 'Fast memory beside the processor, larger than in most PCs of the time.'],
            rom: ['Boot PROM', 'OpenBoot, with a command prompt of its own. You can test hardware and write small programs in Forth before any system loads.'],
            battery: ['Clock and identity chip', 'It keeps the time with a sealed battery. It also stores the machine’s network address and host ID.'],
            ram: ['Memory modules', 'Error-correcting modules, added in pairs.'],
            ports: ['Rear connectors', 'SCSI, Ethernet, serial, printer, and audio are standard. A Sun was expected to join a network.'],
            keyboard: ['Keyboard port', 'Sun’s own connector. The mouse plugs into the keyboard.'],
            'hard-disk': ['SCSI hard disk', 'It slides into a connector without cables.'],
            floppy: ['Floppy drive', 'It has no eject button. Solaris ejects the disk by command. This model’s slot opens on the side.'],
            'cd-drive': ['SCSI CD-ROM drive', 'Solaris was installed from here.'],
            cover: ['Cover', 'The low, wide “pizza box” shape fits under a heavy monitor.'],
        },
    },
    'mandrake-61': {
        intro: 'A home PC from the first Pentium II years. Linux-Mandrake added the KDE desktop to Red Hat’s system to make Linux friendly on machines like this.',
        parts: {
            cpu: cartridge('Pentium II, 400 MHz', 'The Pentium Pro’s design made affordable.'), slots: pciSlots, support: slot1, ram: dimm,
            'display-card': ['AGP display card', '3D graphics with its own memory. Linux drivers for 3D were just appearing.'],
            'sound-card': ['Modem card', 'Many cheap modems left their work to Windows software. Linux users learned to look for the other kind.'],
        },
    },
    win98se: {
        intro: 'A fast home PC of 1999, with 3D graphics, USB, and a disk of many gigabytes. Windows 98 Second Edition had drivers for all of it.',
        parts: {
            cpu: cartridge('Pentium II', 'It adds MMX instructions for sound and video to the Pentium Pro’s design.'), slots: pciSlots, support: slot1, ram: dimm,
            ports: ['Rear connectors', 'Two USB ports join the older sockets. A device can be plugged in while the PC is running.'],
            'display-card': ['AGP 3D card', 'It draws textured triangles in hardware. Games changed completely in about three years.'],
            'sound-card': ['Sound card', 'An ISA card, which still worked with older DOS games.'],
            'network-card': ['Network card', 'For a home network or one of the first cable modems.'],
            'cd-drive': ['32-speed CD-ROM drive', 'It reads up to 32 times faster than a music player.'],
        },
    },
    winme: {
        intro: 'A colorful home PC of 2000 for photos, music, and the web. Windows Me added a movie editor, a media player, and System Restore.',
        parts: {
            cpu: ['Pentium III', 'The cache moved onto the processor chip itself, so the cartridge gave way to a small socket again. A heat sink and fan sit on top.'],
            slots: ['PCI slots', 'The old ISA slot is gone after nearly twenty years.'],
            support: ['Chipset', 'Two chips connect the processor, memory, AGP, PCI, disks, and USB.'], ram: dimm,
            ports: ['Rear connectors', 'USB for the camera, scanner, and printer, with sound built into the board.'],
            'sound-card': ['56K modem', 'Home internet access in 2000 was mostly by telephone.'],
            'display-card': ['AGP display card', '3D graphics for games and smooth video playback.'],
            'cd-drive': ['DVD and CD-RW drives', 'One plays films. The other records discs, and it filled many homes with mix CDs.'],
            cover: ['Case', 'After the iMac, PC makers discovered color.'],
        },
    },
    win2000: {
        intro: 'An office PC meant to be bought by the hundred, managed over the network, and opened quickly for service.',
        parts: {
            cpu: cartridge('Pentium III', 'It adds instructions for 3D and video.'), slots: pciSlots, support: slot1, ram: dimm,
            'network-card': ['Network card', '100 megabits a second. Technicians could wake the PC and install Windows 2000 over the network.'],
            'display-card': ['AGP display card', 'A plain business card. Sharp text mattered more than 3D.'],
            'hard-disk': ['Hard disk', 'Windows 2000 formats it as NTFS, which records changes in a log so it recovers after a power cut.'],
        },
    },
    'freebsd-351': {
        intro: 'One server from the rack. FreeBSD on machines like this ran some of the busiest web sites of 2000, often for months without a restart.',
        parts: {
            cpu: cartridge('Pentium II', 'FreeBSD 3 could also use a second one, side by side.'), support: slot1, slots: pciSlots,
            ram: ['Memory modules', 'Server memory carries extra chips that detect and correct errors.'],
            'hard-disk': ['Hot-plug SCSI disks', 'Each disk is in its own carrier. A failed one can be replaced while the server runs.'],
            'disk-card': ['SCSI controller', 'It runs all the disks and can queue many requests at once.'],
            'network-card': ['Network card', 'The server’s real job is to feed this card.'],
            fan: ['Cooling fans', 'They pull air from front to back, the way a rack of servers is cooled.'],
            psu: ['Hot-plug power supply', 'A second one can be added so that either may fail without stopping the server.'],
            cover: ['Cover', 'It lifts off after the server slides out of the rack on rails.'],
        },
    },
};

// The parts to label in a machine's picture, from the outside in.
const order = [
    'cover', 'console', 'picture-tube', 'speaker', 'cpu', 'fpu', 'cache', 'support', 'ram', 'ram-card', 'rom', 'battery', 'slots', 'sbus', 'agp', 'riser',
    'video', 'display-card', 'disk-card', 'floppy-card', 'sound-card', 'network-card', 'keyboard', 'cassette', 'ports',
    'floppy-525', 'floppy', 'hard-disk', 'cd-drive', 'psu', 'fan',
];

export function machineParts(id, places) {
    const machine = machines[id];
    const spots = places[id];
    if (!machine || !spots) return null;
    const parts = Object.keys(spots).toSorted((a, b) => order.indexOf(a) - order.indexOf(b)).map(key => {
        const [name, text] = machine.parts[key] || common[key];
        return { key, name, text, ...spots[key] };
    });
    return { intro: machine.intro, parts };
}
