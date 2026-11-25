const primary = {
  50: '#E8F5F3', 100: '#C5E6E1', 200: '#9ED4CC', 500: '#1A9A89',
  600: '#128576', 700: '#0E6B5F', 800: '#0B554C', 900: '#083F38',
} as const;
export const theme = {
  primary,
  color: {
    text: '#183A3A', textSecondary: '#4F6665', textDisabled: '#9BAFAC',
    background: '#F4F7F5', surface: '#FFFFFF', surfaceMuted: '#EDF3F0',
    border: '#DCE7E2', borderStrong: '#B9CCC6', focus: primary[600],
    danger: {fg:'#B42318', bg:'#FEF3F2', border:'#FDA29B'},
    warning: {fg:'#B54708', bg:'#FFFAEB', border:'#FEC84B'},
    success: {fg:'#067647', bg:'#ECFDF3', border:'#6CE9A6'},
    info: {fg:'#175CD3', bg:'#EFF8FF', border:'#84CAFF'},
    neutral: {fg:'#4F6665', bg:'#EDF3F0', border:'#B9CCC6'},
  },
  space: {xs:4, sm:8, md:12, lg:16, screen:20, section:24, xl:32, xxl:40},
  radius: {field:12, button:12, card:16, chip:999, sheet:24},
  elevation: {card:1, sheet:8, toast:6},
  touch: {min:48, small:40, capture:56, smallSlop:4},
  icon: {size:24, stroke:1.75},
  motion: {fast:120, normal:200, sheet:300, shimmer:1200, pressedOpacity:.85, pressedScale:.98},
  fontScaleCap:1.3,
  type: {
    display:{fontFamily:'Manrope_800ExtraBold',fontSize:28,lineHeight:36},
    h1:{fontFamily:'Manrope_700Bold',fontSize:24,lineHeight:32},
    h2:{fontFamily:'Manrope_700Bold',fontSize:20,lineHeight:28},
    title:{fontFamily:'DMSans_600SemiBold',fontSize:17,lineHeight:24},
    body:{fontFamily:'DMSans_400Regular',fontSize:15,lineHeight:22},
    callout:{fontFamily:'DMSans_500Medium',fontSize:14,lineHeight:20},
    caption:{fontFamily:'DMSans_500Medium',fontSize:12,lineHeight:16},
    overline:{fontFamily:'DMSans_600SemiBold',fontSize:11,lineHeight:16,textTransform:'uppercase',letterSpacing:.6},
  },
} as const;
export const sentimentTone = {Positive:'success',Neutral:'neutral',Concerned:'warning',Critical:'danger'} as const;
