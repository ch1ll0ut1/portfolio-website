/**
 * The single-key shortcuts, in the order the shortcuts overlay lists them,
 * which the palette's and the overlay's hints both name. `L` only while German
 * is offered (`german`). The `G` chords are not single keys.
 */
export const singleKeyNames = (german: boolean): string[] => german ? ['T', 'L', '?'] : ['T', '?'];
