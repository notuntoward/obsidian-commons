/**
 * Returns the closest existing entries for a typed value.
 * Comparisons trim and lowercase text, but results preserve the original strings.
 */
export function rankCandidates(input: string, existing: readonly string[], limit = 5): string[] {
    const query = normalize(input);
    const maxResults = Math.max(0, Math.floor(limit));
    if (!query || maxResults === 0) return [];

    const threshold = Math.max(2, Math.floor(query.length * 0.3));
    const ranked = existing
        .map((value) => {
            const normalized = normalize(value);
            return {
                value,
                normalized,
                exact: normalized === query,
                distance: damerauLevenshtein(query, normalized),
            };
        })
        .filter(
            ({ normalized, distance }) =>
                normalized.length > 0 && (distance <= threshold || normalized.includes(query)),
        );

    ranked.sort(
        (left, right) =>
            Number(right.exact) - Number(left.exact) ||
            left.distance - right.distance ||
            left.normalized.localeCompare(right.normalized) ||
            compareOriginal(left.value, right.value),
    );

    return ranked.slice(0, maxResults).map(({ value }) => value);
}

function normalize(value: string): string {
    return value.trim().toLowerCase();
}

function compareOriginal(left: string, right: string): number {
    return left < right ? -1 : left > right ? 1 : 0;
}

/** Unrestricted Damerau-Levenshtein distance, including adjacent transpositions. */
function damerauLevenshtein(left: string, right: string): number {
    const leftLength = left.length;
    const rightLength = right.length;
    const maxDistance = leftLength + rightLength;
    const matrix = Array.from({ length: leftLength + 2 }, () =>
        Array<number>(rightLength + 2).fill(0),
    );

    matrix[0][0] = maxDistance;
    for (let i = 0; i <= leftLength; i++) {
        matrix[i + 1][0] = maxDistance;
        matrix[i + 1][1] = i;
    }
    for (let j = 0; j <= rightLength; j++) {
        matrix[0][j + 1] = maxDistance;
        matrix[1][j + 1] = j;
    }

    const lastRowForCharacter = new Map<string, number>();
    for (let i = 1; i <= leftLength; i++) {
        let lastMatchingColumn = 0;
        for (let j = 1; j <= rightLength; j++) {
            const matchingRow = lastRowForCharacter.get(right[j - 1]) ?? 0;
            const matchingColumn = lastMatchingColumn;
            let substitutionCost = 1;

            if (left[i - 1] === right[j - 1]) {
                substitutionCost = 0;
                lastMatchingColumn = j;
            }

            matrix[i + 1][j + 1] = Math.min(
                matrix[i][j] + substitutionCost,
                matrix[i + 1][j] + 1,
                matrix[i][j + 1] + 1,
                matrix[matchingRow][matchingColumn] +
                    (i - matchingRow - 1) +
                    1 +
                    (j - matchingColumn - 1),
            );
        }
        lastRowForCharacter.set(left[i - 1], i);
    }

    return matrix[leftLength + 1][rightLength + 1];
}