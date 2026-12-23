; Boot sector: endless integer/memory loop, ticks a counter in text VRAM.
bits 16
org 0x7c00
start:
    cli
    xor ax, ax
    mov ss, ax
    mov sp, 0x7c00
    sti
    mov ax, 0xb800
    mov es, ax
    mov ax, 0x0003          ; 80x25 text (no-op on CGA/EGA defaults)
    int 0x10
    mov ax, 0xb800
    mov es, ax
    mov word [es:0], 0x1f42        ; "B" marker
    mov word [es:2], 0x1f42
outer:
    inc word [es:4]
    mov si, 0x8000
    mov cx, 2000
inner:
    mov ax, [si]
    add ax, cx
    mov bx, ax
    imul bx
    xor [si], ax
    add si, 2
    and si, 0x8fff
    or si, 0x8000
    loop inner
    jmp outer
times 510-($-$$) db 0
dw 0xaa55
