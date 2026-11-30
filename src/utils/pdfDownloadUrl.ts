/**
 * URL de téléchargement d'un PDF généré (download_url renvoyée par le backend).
 *
 * Le backend construit une URL absolue ; derrière un proxy TLS mal configuré elle peut
 * arriver en http:// alors que la page est en https:// → bloquée (Mixed Content).
 * Une URL du même hôte que la page est donc ramenée à un chemin relatif (même origine,
 * même protocole). Une URL d'un autre hôte en http:// sur une page https:// passe en https://.
 */
export function normalizePdfDownloadUrl(
    url: string,
    page: { protocol: string; host: string } | null =
        typeof window !== 'undefined' ? window.location : null
): string {
    if (!page || !/^https?:\/\//i.test(url)) return url
    let parsed: URL
    try {
        parsed = new URL(url)
    } catch {
        return url
    }
    if (parsed.host === page.host) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`
    }
    if (page.protocol === 'https:' && parsed.protocol === 'http:') {
        parsed.protocol = 'https:'
        return parsed.toString()
    }
    return url
}
