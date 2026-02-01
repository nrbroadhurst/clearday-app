import React, { createContext, useContext, useState, useEffect } from 'react';

const ColorCustomizationContext = createContext();

export function ColorCustomizationProvider({ children }) {
  const [backgroundBrightness, setBackgroundBrightness] = useState(() => {
    const stored = localStorage.getItem('color_bg_brightness');
    return stored ? parseFloat(stored) : 0; // 0 = default, -75 to +10 range
  });

  const [energySaturation, setEnergySaturation] = useState(() => {
    const stored = localStorage.getItem('color_energy_saturation');
    return stored ? parseFloat(stored) : 0; // 0 = default, -75 to +50 range
  });

  useEffect(() => {
    localStorage.setItem('color_bg_brightness', backgroundBrightness.toString());
    localStorage.setItem('color_energy_saturation', energySaturation.toString());
  }, [backgroundBrightness, energySaturation]);

  return (
    <ColorCustomizationContext.Provider value={{
      backgroundBrightness,
      setBackgroundBrightness,
      energySaturation,
      setEnergySaturation
    }}>
      {children}
    </ColorCustomizationContext.Provider>
  );
}

export function useColorCustomization() {
  const context = useContext(ColorCustomizationContext);
  if (!context) {
    throw new Error('useColorCustomization must be used within ColorCustomizationProvider');
  }
  return context;
}
