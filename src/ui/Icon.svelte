<script lang="ts" module>
  // Drawn on 24 squares with a line of 1.9.
  const shapes = {
    back: 'M14.5 5.5 8 12l6.5 6.5',
    next: 'M9.5 5.5 16 12l-6.5 6.5',
    down: 'M5.5 9.5 12 16l6.5-6.5',
    close: 'M6 6l12 12M18 6 6 18',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    check: 'M5 12.6 9.8 17.5 19 7',
    search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.4 15.4 20 20',
    bag: 'M5.5 8h13l1 12h-15zM9 10.5V7a3 3 0 0 1 6 0v3.5',
    receipt: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    route: 'M4 18.5h9.5a3.6 3.6 0 0 0 0-7.2H10a3.4 3.4 0 0 1 0-6.8h9.5M16.5 1.8l3.2 2.7-3.2 2.7',
    pan: 'M3 10h12.5c0 4-2.6 6.5-6.2 6.5S3 14 3 10zM15.5 11.2 21 9.5M6.5 7c0-1.2 1-1.4 1-2.6M10.5 7c0-1.2 1-1.4 1-2.6',
    tower: 'M7 20.5v-17h10v17M4.5 20.5h15M10.2 7.3h3.6M10.2 10.8h3.6M10.2 14.3h3.6',
    lift: 'M5 3.5h14v17H5zM9 11l3-3.2L15 11M9 13.5l3 3.2 3-3.2',
    pin: 'M12 21c4-4.6 6-7.8 6-10.6A6 6 0 0 0 6 10.4C6 13.2 8 16.4 12 21zM12 12.4v-4',
    signal: 'M4 19v-3M9.3 19v-6.5M14.6 19V9M20 19V5',
    nosignal: 'M4 19v-3M9.3 19v-6.5M20 19v-3M20 10V5M4 4l16 16',
    sky: 'M12 13.5v7M8 20.5h8M7.5 15.5a6.3 6.3 0 0 1 0-9M16.5 15.5a6.3 6.3 0 0 0 0-9M4.6 18.2a10 10 0 0 1 0-14.4M19.4 18.2a10 10 0 0 0 0-14.4M12 11h.1',
    clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2.2',
    star: 'M12 3.8l2.5 5.3 5.8.7-4.3 4 1.2 5.8L12 16.7l-5.2 2.9L8 13.8l-4.3-4 5.8-.7z',
    scan: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8.5 8.5h7v7h-7z',
    alone: 'M13.5 4.5h6v6M19 5l-8 8M10 5.5H5v13.5h13.5V14',
    again: 'M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4.3h-4.3',
    note: 'M5 4.5h14v10.5l-4.5 4.5H5zM14.5 19.5V15H19M8.5 9h7M8.5 12.5h4',
    bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10.3 21h3.4',
    nobell: 'M8.2 6.4A6 6 0 0 1 18 11v4.6M16.4 18.5H4.5L6 17v-6c0-.6.1-1.2.3-1.7M10.3 21h3.4M4 4l16 16',
    list: 'M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.1M4 12h.1M4 17.5h.1',
    straight: 'M12 20.5v-16M6 10.5l6-6 6 6',
    left: 'M18.5 20.5v-6.2a5 5 0 0 0-5-5H5M10.5 3.8 5 9.3l5.5 5.5',
    right: 'M5.5 20.5v-6.2a5 5 0 0 1 5-5H19M13.5 3.8 19 9.3l-5.5 5.5',
    slightleft: 'M15.5 20.5v-6.3L7 5.7M7 12V5.7h6.3',
    slightright: 'M8.5 20.5v-6.3L17 5.7M17 12V5.7h-6.3',
    turn: 'M17.5 20.5V9.3a4.8 4.8 0 0 0-9.6 0v7.4M3.5 12.4l4.4 4.4 4.4-4.4',
    arrive: 'M12 20.5v-8M12 12.5l-4 0M6 3.5h12v9H6zM9.5 3.5v9M14.5 3.5v9M6 8h12',
    city: 'M4 20.5V9.5h5M9 20.5v-17h6v17M15 12.5h5v8M2.5 20.5h19M12 7.5v.1M12 11.5v.1M12 15.5v.1',
    chart: 'M4 20.5h16M7 17v-5M12 17V5.5M17 17V9',
    copy: 'M9 9h10.5v11.5H9zM15 9V3.5H4.5V15H9',
    key: 'M15 4a4.8 4.8 0 1 1 0 9.6A4.8 4.8 0 0 1 15 4zM11.5 12.4 4 20M6.8 17.2l2.6 2.6',
    send: 'M20.5 3.5 10 14M20.5 3.5 14.2 20.5 10 14 3.5 9.8z',
    tap: 'M12 8.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z',
  };
  export type IconName = keyof typeof shapes;
</script>

<script lang="ts">
  const { name, size = 22, fill = false }: { name: IconName; size?: number; fill?: boolean } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={fill ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="1.9"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={shapes[name]} />
</svg>
