import { createContext, useContext, type ReactNode, type MutableRefObject } from 'react';

export const CarouselPressLockContext = createContext<MutableRefObject<boolean> | null>(null);

export function CarouselPressLock({
  lockedRef,
  children,
}: {
  lockedRef: MutableRefObject<boolean>;
  children: ReactNode;
}) {
  return (
    <CarouselPressLockContext.Provider value={lockedRef}>
      {children}
    </CarouselPressLockContext.Provider>
  );
}

export function useCarouselPressLock() {
  return useContext(CarouselPressLockContext);
}
