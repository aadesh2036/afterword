import { createContext, useContext } from 'react';
export const TourContext = createContext<{ step: number; setStep: (n: number) => void }>({
  step: -1,
  setStep: () => {},
});
export function useTour() {
  const context = useContext(TourContext);
  return {
    ...context,
    mark: (step: number) =>
      context.step < 0
        ? undefined
        : context.step === step
          ? { borderWidth: 3, borderColor: '#CB7029', borderRadius: 17 }
          : { opacity: 0.36 },
  };
}
