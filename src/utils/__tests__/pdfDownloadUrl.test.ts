import { describe, expect, it } from 'vitest'
import { normalizePdfDownloadUrl } from '@/utils/pdfDownloadUrl'

const page = { protocol: 'https:', host: 'prolog-ims.smatch.ma' }

describe('normalizePdfDownloadUrl', () => {
    it('même hôte en http -> chemin relatif (plus de Mixed Content)', () => {
        expect(normalizePdfDownloadUrl(
            'http://prolog-ims.smatch.ma/media/pdf_tasks/Job_inventaire_INV-1.pdf', page,
        )).toBe('/media/pdf_tasks/Job_inventaire_INV-1.pdf')
    })

    it('autre hôte en http sur page https -> https', () => {
        expect(normalizePdfDownloadUrl('http://cdn.example.com/a.pdf?x=1', page))
            .toBe('https://cdn.example.com/a.pdf?x=1')
    })

    it('chemin relatif inchangé', () => {
        expect(normalizePdfDownloadUrl('/media/a.pdf', page)).toBe('/media/a.pdf')
    })

    it('page http : autre hôte inchangé', () => {
        expect(normalizePdfDownloadUrl('http://cdn.example.com/a.pdf', { protocol: 'http:', host: 'localhost:8080' }))
            .toBe('http://cdn.example.com/a.pdf')
    })
})
