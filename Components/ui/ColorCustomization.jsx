import { Slider } from '@/components/ui/slider';
import { useColorCustomization } from '@/contexts/ColorCustomizationContext';

export function ColorCustomization() {
  const {
    backgroundBrightness,
    setBackgroundBrightness,
    energySaturation,
    setEnergySaturation
  } = useColorCustomization();

  return (
    <div className="flex items-center gap-6">
      {/* Background Brightness */}
      <div className="flex items-center gap-3">
        <label className="text-xs text-stone-600 whitespace-nowrap">Background</label>
        <div className="flex items-center gap-2 w-32">
          <Slider
            value={[backgroundBrightness]}
            onValueChange={(value) => setBackgroundBrightness(value[0])}
            min={-75}
            max={10}
            step={1}
            className="flex-1"
          />
        </div>
      </div>

      {/* Energy Task Colors */}
      <div className="flex items-center gap-3">
        <label className="text-xs text-stone-600 whitespace-nowrap">Energy Colors</label>
        <div className="flex items-center gap-2 w-32">
          <Slider
            value={[energySaturation]}
            onValueChange={(value) => setEnergySaturation(value[0])}
            min={-75}
            max={50}
            step={1}
            className="flex-1"
          />
        </div>
      </div>
    </div>
  );
}
