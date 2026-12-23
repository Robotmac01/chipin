/** Official marks. Zama allows black or white only, with proportions unchanged. */
export function BnbChain({ size = 22 }: { size?: number }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path fill="currentColor" d="M5.631 3.676 12.001 0l6.367 3.676-2.34 1.358L12 2.716 7.972 5.034l-2.34-1.358Zm12.737 4.636-2.34-1.358L12 9.272 7.972 6.954l-2.34 1.358v2.716l4.026 2.318v4.636L12 19.341l2.341-1.359v-4.636l4.027-2.318V8.312Zm0 7.352v-2.716l-2.34 1.358v2.716l2.34-1.358Zm1.663.96-4.027 2.318v2.717l6.368-3.677V10.63l-2.34 1.358v4.636Zm-2.34-10.63 2.34 1.358v2.716l2.341-1.358V5.994l-2.34-1.358-2.342 1.358ZM9.657 19.926v2.716L12 24l2.341-1.358v-2.716l-2.34 1.358-2.343-1.358Zm-4.027-4.262 2.341 1.358v-2.716l-2.34-1.358v2.716Zm4.027-9.67L12 7.352l2.341-1.358-2.34-1.358-2.343 1.358Zm-5.69 1.358L6.31 5.994 3.968 4.636l-2.34 1.358V8.71l2.34 1.358V7.352Zm0 4.636-2.34-1.358v7.352l6.368 3.677v-2.717l-4.028-2.318v-4.636Z" />
      </svg>
      BNB Chain
    </span>
  );
}

export function Zama({ height = 15 }: { height?: number }) {
  return (
    <svg className="logo" viewBox="0 0 1565 326" height={height} width={(height * 1565) / 326} role="img" aria-label="Zama">
      <path fill="currentColor" fillRule="evenodd" d="M7 0H303V120L93 274H309V326H0V274L303 54H7ZM471 0H593L707 326H643L610 231H452L419 326H355ZM530 0L470 180H592ZM769 0H886L963.5 265L1037 0H1158V326H1093V0L999 326H926L834 0V326H769ZM1329 0H1451L1565 326H1501L1468 231H1310L1277 326H1213ZM1388 0L1328 180H1450Z" />
    </svg>
  );
}
