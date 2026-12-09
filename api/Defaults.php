<?php
declare(strict_types=1);

namespace Cigma;

use PDO;

final class Defaults
{
    private const UNIVERSITY_URLS = [
        'University of Belgrade' => 'https://www.bg.ac.rs/en/',
        'University of Novi Sad' => 'https://www.uns.ac.rs/index.php/en/',
        'Singidunum University' => 'https://eng.singidunum.ac.rs/',
        'University of Kragujevac' => 'https://kg.ac.rs/eng/',
        'University of Niš' => 'https://www.ni.ac.rs/en/',
        'Belgrade Metropolitan University' => 'https://www.metropolitan.ac.rs/en/',
        'Specialized private institution' => 'https://raf.edu.rs/',
        'European University' => 'https://eu.edu.ge/en',
        'University of Georgia' => 'https://www.ug.edu.ge/en',
        'Batumi Shota Rustaveli State University' => 'https://www.bsu.edu.ge/?lang=en',
    ];

    public static function sanitizeSafeUrl(?string $value): string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return '';
        }
        if (str_starts_with($raw, '/') && !str_starts_with($raw, '//')) {
            return $raw;
        }
        $parts = parse_url($raw);
        if (!is_array($parts) || empty($parts['scheme'])) {
            return '';
        }
        $scheme = strtolower((string) $parts['scheme']);
        if ($scheme === 'https' || $scheme === 'http') {
            return $raw;
        }
        return '';
    }

    public static function sanitizeImageSrc(?string $value): string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return '';
        }
        if (preg_match('/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+\/=]+$/i', $raw) === 1) {
            return $raw;
        }
        return self::sanitizeSafeUrl($raw);
    }

    private static function getProgramCountry(array $program): string
    {
        $city = (string) ($program['city'] ?? '');
        $id = (string) ($program['id'] ?? '');
        if ($city === 'Tbilisi' || $city === 'Batumi' || str_contains($id, 'georgia')) {
            return 'Georgia';
        }
        return 'Serbia';
    }

    private static function getCityCountry(string $city): string
    {
        return ($city === 'Tbilisi' || $city === 'Batumi') ? 'Georgia' : 'Serbia';
    }

    private static function getRecordVerificationLabel(array $program): string
    {
        if (self::getProgramCountry($program) === 'Georgia') {
            return 'Package estimate · Confirm 2027/28';
        }
        $text = ((string) ($program['description'] ?? '')) . ' ' . implode(' ', $program['details'] ?? []);
        $hasHistorical = preg_match('/2026\/27/', $text) === 1;
        $hasTuition = false;
        foreach ($program['details'] ?? [] as $detail) {
            if (
                preg_match('/\btuition\b/i', (string) $detail) === 1 &&
                preg_match('/\$|€|RSD|din|euro|per academic year|per year|per 60 ECTS/i', (string) $detail) === 1
            ) {
                $hasTuition = true;
                break;
            }
        }
        if ($hasHistorical && $hasTuition) {
            return '2026/27 published archive';
        }
        if ($hasHistorical) {
            return '2026/27 archive · Confirm tuition';
        }
        return 'Confirm 2027/28 fees & intake';
    }

    public static function getDefaultCmsContent(): array
    {
        $dirPath = __DIR__ . '/directory.json';
        $raw = is_file($dirPath) ? json_decode((string) file_get_contents($dirPath), true) : [];
        if (!is_array($raw)) {
            $raw = [];
        }

        $institutions = array_map(function (array $inst): array {
            $uni = (string) ($inst['university'] ?? '');
            $inst['officialUrl'] = self::UNIVERSITY_URLS[$uni] ?? '';
            return $inst;
        }, $raw['institutions'] ?? []);

        $programs = array_map(function (array $prog): array {
            $uni = (string) ($prog['university'] ?? '');
            $prog['officialUrl'] = self::UNIVERSITY_URLS[$uni] ?? '';
            $prog['verificationLabel'] = self::getRecordVerificationLabel($prog);
            return $prog;
        }, $raw['programs'] ?? []);

        $cityBudgets = array_map(function (array $budget): array {
            $budget['country'] = self::getCityCountry((string) ($budget['city'] ?? ''));
            return $budget;
        }, $raw['cityBudgets'] ?? []);

        $places = [
            [
                'id' => 'belgrade-rivers',
                'name' => 'Belgrade',
                'country' => 'Serbia',
                'kicker' => 'Serbia · Capital',
                'line' => 'The capital, seen from Kalemegdan.',
                'body' => 'Belgrade sits where the Sava meets the Danube and holds Serbia’s largest concentration of universities, museums, and transport. Faculties are spread across the city, so the neighbourhood you choose shapes your whole student week.',
                'image' => '/media/belgrade-rivers.jpg',
                'alt' => 'The Victor monument at Kalemegdan looking over the Sava and Danube in Belgrade',
                'credit' => 'Radosław Botev',
                'creditHref' => 'https://commons.wikimedia.org/wiki/File:Sava_and_Danube_in_Belgrade,_view_from_Kalemegdan_Park_at_the_Victor_statue.jpg',
                'license' => 'CC BY 3.0 pl',
                'licenseHref' => 'https://creativecommons.org/licenses/by/3.0/pl/deed.en',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'tbilisi-skyline',
                'name' => 'Tbilisi',
                'country' => 'Georgia',
                'kicker' => 'Georgia · Capital',
                'line' => 'Mtkvari River and the Bridge of Peace in golden light.',
                'body' => 'Tbilisi stretches along the Mtkvari River beneath the Caucasus foothills, pairing centuries-old neighbourhoods with active English-taught medical and dental campuses at European University and the University of Georgia.',
                'image' => '/media/tbilisi-river.jpg',
                'alt' => 'Tbilisi overlooking the Mtkvari River, Bridge of Peace, and Caucasus foothills',
                'credit' => '',
                'creditHref' => '',
                'license' => '',
                'licenseHref' => '',
                'showInHero' => true,
                'showInExplorer' => false,
            ],
            [
                'id' => 'novi-sad-night',
                'name' => 'Novi Sad',
                'country' => 'Serbia',
                'kicker' => 'Serbia · Danube',
                'line' => 'The Danube from Petrovaradin.',
                'body' => 'Novi Sad is a major university city with a strong identity of its own: the Danube, Petrovaradin Fortress, walkable streets, and a rich Vojvodina mix of languages, food, and architecture.',
                'image' => '/media/novi-sad-danube.jpg',
                'alt' => 'Night view of Novi Sad and the Danube from Petrovaradin Fortress',
                'credit' => 'Skelanard',
                'creditHref' => 'https://commons.wikimedia.org/wiki/File:Varadin_bridge_and_Novi_Sad_from_Petrovaradin_Fortress.jpg',
                'license' => 'CC BY-SA 4.0',
                'licenseHref' => 'https://creativecommons.org/licenses/by-sa/4.0/',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'tbilisi-campus',
                'name' => 'Tbilisi',
                'country' => 'Georgia',
                'kicker' => 'Georgia · Campus Life',
                'line' => 'International medical & university cohorts in Tbilisi.',
                'body' => 'Students from South Asia, the Middle East, Africa, and Europe study General Medicine and Dentistry BDS in Tbilisi, sharing apartment districts in Saburtalo and Vake and completing clinical training across local teaching hospitals.',
                'image' => '/media/georgia-campus.jpg',
                'alt' => 'International university students walking across a sunlit stone campus in Tbilisi, Georgia',
                'credit' => '',
                'creditHref' => '',
                'license' => '',
                'licenseHref' => '',
                'showInHero' => true,
                'showInExplorer' => false,
            ],
            [
                'id' => 'tbilisi',
                'name' => 'Tbilisi',
                'country' => 'Georgia',
                'kicker' => 'Georgia · Old Town',
                'line' => 'Old Tbilisi beneath the Narikala fortress.',
                'body' => 'Tbilisi combines a historic hillside old town with a fast-growing international student community, distinct D3 study visa and residence-permit steps, and competitive annual US-dollar tuition packages.',
                'image' => '/media/tbilisi-old-town.jpg',
                'alt' => 'Old Tbilisi town overlooking the river and Narikala fortress',
                'credit' => 'GeoO',
                'creditHref' => 'https://commons.wikimedia.org/wiki/File:Old_Tbilisi_town_in_Tbilisi,_Georgia.jpg',
                'license' => 'CC BY-SA 4.0',
                'licenseHref' => 'https://creativecommons.org/licenses/by-sa/4.0/',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'nis',
                'name' => 'Niš',
                'country' => 'Serbia',
                'kicker' => 'Serbia · The south',
                'line' => 'A fortress that is still a city gate.',
                'body' => 'Niš connects students to southern Serbia. The stone fortress sits along the walk into town, and lower living costs make it an attractive alternative to larger capitals.',
                'image' => '/media/nis-fortress.jpg',
                'alt' => 'The stone entrance gate to Niš Fortress under a blue sky',
                'credit' => 'MrPanyGoff; credited to Plamen Agov',
                'creditHref' => 'https://commons.wikimedia.org/wiki/File:Ni%C5%A1_Fortress,_Ni%C5%A1,_Serbia.jpg',
                'license' => 'CC BY-SA 3.0',
                'licenseHref' => 'https://creativecommons.org/licenses/by-sa/3.0/',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'batumi-coast',
                'name' => 'Batumi',
                'country' => 'Georgia',
                'kicker' => 'Georgia · Black Sea',
                'line' => 'Coastal university living on the Black Sea.',
                'body' => 'Batumi offers English-taught Medical Doctor (MD) study at Batumi Shota Rustaveli State University alongside walkable waterfront avenues and lower everyday costs than Tbilisi.',
                'image' => '/media/batumi-campus.jpg',
                'alt' => 'Palm-lined Batumi waterfront boulevard and Black Sea coastline in Georgia',
                'credit' => '',
                'creditHref' => '',
                'license' => '',
                'licenseHref' => '',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'subotica',
                'name' => 'Subotica',
                'country' => 'Serbia',
                'kicker' => 'Serbia · The north',
                'line' => 'Secession colour on the Hungarian borderlands.',
                'body' => 'Subotica is known for Secession-era architecture and a Serbian-Hungarian cultural setting. Its Faculty of Economics has deep roots here, alongside English-taught sessions held in Novi Sad.',
                'image' => '/media/subotica-palace.jpg',
                'alt' => 'The ornate yellow and green facade of Raichle Palace in Subotica',
                'credit' => 'Aktron',
                'creditHref' => 'https://commons.wikimedia.org/wiki/File:Subotica,_Rajhlova_palata.jpg',
                'license' => 'CC BY 3.0',
                'licenseHref' => 'https://creativecommons.org/licenses/by/3.0/',
                'showInHero' => true,
                'showInExplorer' => true,
            ],
            [
                'id' => 'kragujevac',
                'name' => 'Kragujevac',
                'country' => 'Serbia',
                'kicker' => 'Serbia · Central',
                'line' => 'Central Serbia’s university & medical sciences hub.',
                'body' => 'Kragujevac hosts the University of Kragujevac’s Faculty of Medical Sciences, Economics, and Engineering alongside regional clinical teaching and moderate monthly housing costs.',
                'image' => '/media/kragujevac-campus.jpg',
                'alt' => 'Historic brick and stone academic facade on a sunlit square in Kragujevac, Serbia',
                'credit' => '',
                'creditHref' => '',
                'license' => '',
                'licenseHref' => '',
                'showInHero' => false,
                'showInExplorer' => true,
            ],
        ];

        $generalInfo = $raw['generalInfo'] ?? [];

        return [
            'siteInfo' => $raw['siteInfo'] ?? [],
            'contactChannels' => [
                'advisoryEmail' => '',
                'emailNote' => 'Pending publication · Use inquiry queue meanwhile',
                'phoneWhatsapp' => '',
                'phoneNote' => 'Pending publication · Will be added prior to launch',
                'officeAddress' => '',
                'officeHours' => 'Details to be published before accepting documents or fees',
                'jurisdictionNote' => 'Registered agency details and formal institutional authorizations will be published prior to accepting formal application fees.',
                'verificationNotice' => 'Before paying any fee: Always verify current tuition directly on the university’s official website and obtain a signed written agency agreement stating scope, currency, and refund rules.',
                'statusItems' => [
                    ['label' => 'Direct contacts', 'value' => 'Pending · Added prior to launch'],
                    ['label' => 'Fee & refund terms', 'value' => 'Pending publication · Confirm in writing'],
                    ['label' => '2027/28 tuition & intake', 'value' => 'Verify via official university portal'],
                    ['label' => 'Guidance inquiry queue', 'value' => 'Active · Reference ID issued'],
                ],
            ],
            'institutions' => $institutions,
            'programs' => $programs,
            'cityBudgets' => $cityBudgets,
            'places' => $places,
            'mediaSlots' => [
                'lifeSectionImage' => '/media/georgia-campus.jpg',
                'lifeSectionAlt' => 'International students walking across a sunlit university campus in Tbilisi, Georgia',
                'lifeSectionCaption' => 'International student life in Tbilisi, Georgia',
                'closerImage' => '/media/tbilisi-river.jpg',
                'closerAlt' => 'Tbilisi skyline along the Mtkvari River and Bridge of Peace in golden light, Georgia',
            ],
            'livingConditions' => [
                'lifeCards' => $generalInfo['lifeCards'] ?? [],
                'benefitsCards' => $generalInfo['benefitsCards'] ?? [],
                'communityCards' => $generalInfo['communityCards'] ?? [],
                'steps' => [
                    [
                        'number' => '01',
                        'title' => 'Find your fit',
                        'text' => 'Compare selected programs in Serbia and Georgia. Browse the institution records, degree, city, duration, and quoted fee details, then shortlist the field and destination that suit you.',
                    ],
                    [
                        'number' => '02',
                        'title' => 'Get an application plan',
                        'text' => 'Cigma provides intermediary guidance to help review program-specific requirements, documents, tuition, exams, deadlines, and residence steps. The institution controls the official rules and decisions.',
                    ],
                    [
                        'number' => '03',
                        'title' => 'Prepare for the institution application',
                        'text' => "Use the selected institution's official application process. Verify every fee and deadline directly before applying or paying.",
                    ],
                ],
                'readinessItems' => [
                    ['id' => 'requirements', 'label' => 'I have checked the exact entry requirements for my chosen program.'],
                    ['id' => 'education', 'label' => 'I can obtain my school or university diploma and transcripts.'],
                    ['id' => 'recognition', 'label' => 'I have checked whether qualification recognition, translation, or legalization is required.'],
                    ['id' => 'language', 'label' => "I have checked the program's English-language evidence or exam requirement."],
                    ['id' => 'budget', 'label' => 'I have estimated tuition, housing, living costs, and one-time fees.'],
                    ['id' => 'visa', 'label' => 'I have checked the visa and residence steps that apply to my nationality.'],
                ],
                'arrivalGuides' => [
                    'serbia' => [
                        'label' => 'Serbia',
                        'note' => 'Serbian immigration and ENIC/NARIC recognition timelines vary by faculty, city, and nationality.',
                        'items' => [
                            [
                                'stage' => 'Before applying',
                                'title' => 'ENIC/NARIC recognition & Apostille',
                                'text' => 'Validate secondary or university diplomas (Apostille/full legalization), prepare notarized Serbian translations, and file ENIC/NARIC qualification recognition ahead of faculty deadlines.',
                            ],
                            [
                                'stage' => 'After an offer',
                                'title' => 'First tuition installment & seat confirmation',
                                'text' => 'Pay the required registration fee or first tuition installment directly to the faculty bank account, submit entrance-exam/English proof, and obtain your official enrollment certificate.',
                            ],
                            [
                                'stage' => 'Before travelling',
                                'title' => 'Serbian D-type study visa',
                                'text' => 'Check whether your passport requires a Serbian D-type long-stay visa at your nearest Serbian embassy/consulate using your enrollment letter, housing proof, and bank statements.',
                            ],
                            [
                                'stage' => 'First days on campus',
                                'title' => 'White card (Beli Karton) & temporary residence',
                                'text' => 'Register your residential address within 24 hours of arrival with local police (or via your landlord), then apply for your temporary student residence permit and health insurance.',
                            ],
                        ],
                    ],
                    'georgia' => [
                        'label' => 'Georgia',
                        'note' => 'Supplied Georgia packages list typical one-time approval and residence fees (~$1,400 total); verify exact official rates directly.',
                        'items' => [
                            [
                                'stage' => 'Before applying',
                                'title' => 'EQE & Ministry of Education approval',
                                'text' => 'Submit school transcripts, passport copy, and online interview verification so the university can process Georgian National Center for Educational Quality Enhancement (EQE) & Ministry recognition.',
                            ],
                            [
                                'stage' => 'After an offer',
                                'title' => 'Ministry decree & official invitation',
                                'text' => 'Once the Rector’s order and Ministry enrollment decree are issued, settle initial tuition or package deposits directly per written invoice and receive your official invitation letter.',
                            ],
                            [
                                'stage' => 'Before travelling',
                                'title' => 'Georgian D3 study visa',
                                'text' => 'If your nationality requires an entry visa, apply for a D3 category study visa via the Georgian consular portal or embassy with your Ministry decree, accommodation booking, and insurance.',
                            ],
                            [
                                'stage' => 'First days on campus',
                                'title' => 'TRC residence extension & local setup',
                                'text' => 'Complete document translation/notarization in Tbilisi or Batumi, file for a one-year student residence card (TRC) before your entry stay expires, and activate a local SIM and metro/transit card.',
                            ],
                        ],
                    ],
                ],
                'catalogAdditions' => [
                    [
                        'title' => "Bachelor's and integrated studies",
                        'items' => [
                            'Management and Organization — University of Belgrade, Faculty of Organizational Sciences',
                            'Information Systems and Technologies — University of Belgrade, Faculty of Organizational Sciences',
                            'Medicine — University of Novi Sad, Faculty of Medicine',
                            'Dental Medicine — University of Novi Sad, Faculty of Medicine',
                            'Nursing — Singidunum University, Faculty of Health and Business Studies',
                            'Physiotherapy — International Center of Professional Studies',
                        ],
                    ],
                    [
                        'title' => "Master's studies",
                        'items' => [
                            'Law and Gender, Intersectionality and Diversity — University of Belgrade, Faculty of Law',
                            'Law and Information Technologies — University of Niš, Faculty of Law',
                            'Law and Digital Technologies — University Business Academy in Novi Sad, Faculty of Law for Commerce and Judiciary',
                            'Information Systems and Technologies — University of Belgrade, Faculty of Organizational Sciences',
                            'Information Security — University of Novi Sad, Faculty of Technical Sciences',
                            'Master of Information Technologies — University of Kragujevac',
                            'Information Technologies — University of Kragujevac, Faculty of Technical Sciences',
                            'Digital Media and Communications — University Business Academy in Novi Sad, Faculty of Social Sciences',
                            'Digital Business — Belgrade Metropolitan University',
                            'Financial Management, Control and Managerial Accounting — University of Belgrade, Faculty of Organizational Sciences',
                            'Financial Management in Public Administration — University of Kragujevac, Faculty of Economics',
                            'Economics — University Business Academy in Novi Sad, Faculty of Social Sciences',
                            'Management (five modules) — University Business Academy in Novi Sad, Faculty of Social Sciences',
                            'HYGIEIA: Health and Wellbeing Across the Lifespan — University of Belgrade, Faculty of Pharmacy',
                        ],
                    ],
                    [
                        'title' => 'Doctoral studies',
                        'items' => ['Software Engineering — Belgrade Metropolitan University'],
                    ],
                ],
            ],
        ];
    }

    public static function sanitizeCmsSectionPayload(string $sectionKey, mixed $rawPayload): mixed
    {
        $defaults = self::getDefaultCmsContent();

        if ($sectionKey === 'places' && is_array($rawPayload)) {
            $fallbackImg = $defaults['places'][0]['image'] ?? '';
            return array_values(array_map(function ($item) use ($fallbackImg) {
                $place = is_array($item) ? $item : [];
                $place['image'] = self::sanitizeImageSrc((string) ($place['image'] ?? '')) ?: $fallbackImg;
                $place['creditHref'] = self::sanitizeSafeUrl((string) ($place['creditHref'] ?? ''));
                $place['licenseHref'] = self::sanitizeSafeUrl((string) ($place['licenseHref'] ?? ''));
                return $place;
            }, $rawPayload));
        }

        if ($sectionKey === 'mediaSlots' && is_array($rawPayload)) {
            $defSlots = $defaults['mediaSlots'];
            return [
                'lifeSectionImage' => self::sanitizeImageSrc((string) ($rawPayload['lifeSectionImage'] ?? '')) ?: $defSlots['lifeSectionImage'],
                'lifeSectionAlt' => (string) ($rawPayload['lifeSectionAlt'] ?? $defSlots['lifeSectionAlt']),
                'lifeSectionCaption' => (string) ($rawPayload['lifeSectionCaption'] ?? $defSlots['lifeSectionCaption']),
                'closerImage' => self::sanitizeImageSrc((string) ($rawPayload['closerImage'] ?? '')) ?: $defSlots['closerImage'],
                'closerAlt' => (string) ($rawPayload['closerAlt'] ?? $defSlots['closerAlt']),
            ];
        }

        if ($sectionKey === 'programs' && is_array($rawPayload)) {
            return array_values(array_map(function ($item) {
                $prog = is_array($item) ? $item : [];
                $prog['officialUrl'] = self::sanitizeSafeUrl((string) ($prog['officialUrl'] ?? ''));
                return $prog;
            }, $rawPayload));
        }

        if ($sectionKey === 'institutions' && is_array($rawPayload)) {
            return array_values(array_map(function ($item) {
                $inst = is_array($item) ? $item : [];
                $inst['officialUrl'] = self::sanitizeSafeUrl((string) ($inst['officialUrl'] ?? ''));
                return $inst;
            }, $rawPayload));
        }

        return $rawPayload;
    }

    public static function loadMergedSiteContent(PDO $pdo): array
    {
        $defaults = self::getDefaultCmsContent();
        $stmt = $pdo->query('SELECT section_key, payload FROM site_config');
        $rows = $stmt->fetchAll();

        $overriddenSections = [];
        $merged = $defaults;

        foreach ($rows as $row) {
            $key = (string) ($row['section_key'] ?? '');
            $rawVal = is_string($row['payload']) ? json_decode($row['payload'], true) : $row['payload'];
            if (!is_array($rawVal)) {
                continue;
            }
            if ($key === 'siteInfo') {
                $merged['siteInfo'] = array_merge($defaults['siteInfo'], $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'contactChannels') {
                $merged['contactChannels'] = array_merge($defaults['contactChannels'], $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'institutions') {
                $merged['institutions'] = self::sanitizeCmsSectionPayload('institutions', $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'programs') {
                $merged['programs'] = self::sanitizeCmsSectionPayload('programs', $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'cityBudgets') {
                $merged['cityBudgets'] = array_values($rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'places') {
                $merged['places'] = self::sanitizeCmsSectionPayload('places', $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'mediaSlots') {
                $merged['mediaSlots'] = self::sanitizeCmsSectionPayload('mediaSlots', $rawVal);
                $overriddenSections[] = $key;
            } elseif ($key === 'livingConditions') {
                $merged['livingConditions'] = array_merge($defaults['livingConditions'], $rawVal);
                $overriddenSections[] = $key;
            }
        }

        return [
            'content' => $merged,
            'overriddenSections' => $overriddenSections,
        ];
    }
}
