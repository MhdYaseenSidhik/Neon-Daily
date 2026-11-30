import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Screens are lazy-loaded; the first import of each can take longer than the 1s default.
configure({ asyncUtilTimeout: 8000 });
