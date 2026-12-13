import { SetMetadata } from '@nestjs/common';
import { INSTRUMENT_LIFECYCLE_KEY } from '../constants/tokens';

export const InstrumentLifecycle = () => SetMetadata(INSTRUMENT_LIFECYCLE_KEY, true);
