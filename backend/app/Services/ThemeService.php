<?php

namespace App\Services;

/**
 * Transparent, rule-based grouping of written feedback. It is NOT AI: each theme is a published list of
 * English, Tamil and Sinhala keywords, so organisers can see exactly why a response was grouped.
 * Original responses are never altered; every theme links back to the responses that matched it.
 */
class ThemeService
{
    /** ASCII keywords match at the start of a word (prefix); other scripts match as substrings. */
    public const THEMES = [
        'health' => ['Health services', ['health', 'hospital', 'clinic', 'medical', 'doctor', 'patient', 'சுகாதார', 'வைத்தியசாலை', 'மருத்துவ', 'සෞඛ්‍ය', 'රෝහල', 'වෛද්‍ය']],
        'education' => ['Education & schools', ['school', 'education', 'student', 'teacher', 'exam', 'university', 'பாடசாலை', 'கல்வி', 'மாணவ', 'ஆசிரிய', 'පාසල', 'අධ්‍යාපන', 'සිසු', 'ගුරු']],
        'certificates' => ['Certificates & registrations', ['certificate', 'birth', 'death', 'marriage', 'registration', 'register', 'licen', 'nic', 'identity card', 'சான்றிதழ்', 'பதிவு', 'பிறப்பு', 'அடையாள', 'සහතික', 'ලියාපදිංචි', 'උප්පැන්න', 'හැඳුනුම්']],
        'land' => ['Land & property', ['land', 'deed', 'property', 'survey', 'காணி', 'உறுதி', 'ඉඩම්', 'ඔප්පු']],
        'payments' => ['Payments, fees & taxes', ['payment', 'pay', 'fee', 'tax', 'bill', 'கட்டணம்', 'வரி', 'கொடுப்பனவு', 'ගෙවීම', 'ගාස්තු', 'බදු']],
        'connectivity' => ['Internet, power & infrastructure', ['internet', 'network', 'connectivity', 'electricity', 'power cut', 'wifi', 'wi-fi', 'broadband', 'signal', 'server', 'infrastructure', 'இணைய', 'மின்சார', 'வலையமைப்பு', 'අන්තර්ජාල', 'විදුලි', 'ජාල', 'යටිතල']],
        'skills' => ['Training & digital skills', ['training', 'train', 'skill', 'literacy', 'awareness', 'workshop', 'பயிற்சி', 'திறன்', 'விழிப்புணர்வு', 'පුහුණු', 'කුසලතා', 'දැනුවත්']],
        'privacy_security' => ['Privacy & security', ['privacy', 'private', 'security', 'secure', 'data protection', 'hack', 'cyber', 'password', 'fraud', 'leak', 'தனியுரிமை', 'பாதுகாப்பு', 'பாதுகாப்பான', 'පෞද්ගලිකත්ව', 'ආරක්ෂාව', 'ආරක්ෂිත', 'සයිබර්']],
        'language_access' => ['Language & accessibility', ['language', 'tamil', 'sinhala', 'translat', 'disab', 'elderly', 'old people', 'accessib', 'blind', 'deaf', 'மொழி', 'மாற்றுத்திறன்', 'முதியோர்', 'භාෂා', 'ආබාධ', 'වැඩිහිටි', 'දෙමළ', 'සිංහල']],
        'ai' => ['AI & automation', ['ai', 'artificial intelligence', 'chatbot', 'automat', 'machine learning', 'செயற்கை நுண்ணறிவு', 'කෘත්‍රිම බුද්ධි']],
        'integration' => ['Integration & single login', ['single login', 'one login', 'single sign', 'integrat', 'shared', 'unified', 'database', 'interoperab', 'connect', 'one system', 'ஒருங்கிணை', 'ஒற்றை', 'ඒකාබද්ධ', 'තනි පිවිසුම']],
        'funding' => ['Funding & cost', ['cost', 'budget', 'fund', 'expensive', 'money', 'afford', 'நிதி', 'செலவு', 'අරමුදල්', 'වියදම', 'මුදල්']],
        'rural_devices' => ['Rural access & devices', ['rural', 'village', 'smartphone', 'phone', 'computer', 'device', 'mobile', 'app', 'கிராம', 'கைபேசி', 'தொலைபேசி', 'ගම්', 'ජංගම', 'දුරකථන']],
        'staff_change' => ['Staff, workload & change', ['staff', 'officer', 'employee', 'resistan', 'attitude', 'workload', 'recruit', 'ஊழியர்', 'உத்தியோகத்தர்', 'அலுவலர்', 'කාර්ය මණ්ඩල', 'නිලධාරී']],
        'welfare' => ['Pensions & welfare', ['pension', 'samurdhi', 'aswesuma', 'welfare', 'subsid', 'ஓய்வூதிய', 'சமுர்த்தி', 'විශ්‍රාම', 'සමෘද්ධි', 'අස්වැසුම']],
        'transparency' => ['Transparency & accountability', ['transparen', 'corrupt', 'bribe', 'accountab', 'ஊழல்', 'வெளிப்படை', 'දූෂණ', 'විනිවිද']],
        'complaints_tracking' => ['Complaints & application tracking', ['complain', 'grievance', 'track', 'status', 'follow up', 'முறைப்பாடு', 'பின்தொடர', 'පැමිණිලි', 'තත්ත්වය']],
        'documents' => ['Documents, letters & files', ['document', 'letter', 'file', 'paper', 'record', 'e-file', 'ஆவண', 'கடித', 'கோப்பு', 'ලේඛන', 'ලිපි', 'ලිපිගොනු']],
    ];

    private const STOPWORDS = ['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'had', 'her', 'was', 'one', 'our', 'out', 'has', 'have', 'from', 'that', 'this', 'with', 'they', 'will', 'would', 'should', 'could', 'there', 'their', 'what', 'when', 'which', 'more', 'also', 'into', 'than', 'them', 'then', 'these', 'those', 'such', 'very', 'need', 'needs', 'must', 'like', 'make', 'some', 'many', 'much', 'about', 'other', 'only', 'been', 'being', 'were', 'it', 'is', 'in', 'of', 'to', 'a', 'an', 'be', 'on', 'or', 'as', 'by', 'at', 'we', 'it\'s', 'its', 'so', 'if', 'do', 'no', 'yes', 'my', 'me', 'i', 'government', 'digital', 'system', 'systems', 'services', 'service', 'plan', 'people', 'public'];

    public function themesFor(string $text): array
    {
        $lower = mb_strtolower($text);
        $hits = [];
        foreach (self::THEMES as $key => [, $keywords]) {
            foreach ($keywords as $kw) {
                if ($this->matches($lower, $kw)) {
                    $hits[] = $key;
                    break;
                }
            }
        }

        return $hits;
    }

    private function matches(string $lower, string $kw): bool
    {
        if (preg_match('/^[\x20-\x7E]+$/', $kw)) {
            $pattern = mb_strlen($kw) <= 3 ? '/\b'.preg_quote($kw, '/').'\b/u' : '/\b'.preg_quote($kw, '/').'/u';

            return (bool) preg_match($pattern, $lower);
        }

        return str_contains($lower, mb_strtolower($kw));
    }

    /**
     * @param  array<int, array{id:int, text:string}>  $responses
     */
    public function analyse(array $responses): array
    {
        $themes = [];
        foreach (self::THEMES as $key => [$label]) {
            $themes[$key] = ['key' => $key, 'label' => $label, 'count' => 0, 'response_ids' => []];
        }
        $terms = [];
        foreach ($responses as $r) {
            foreach ($this->themesFor($r['text']) as $t) {
                $themes[$t]['count']++;
                $themes[$t]['response_ids'][] = $r['id'];
            }
            foreach (array_unique($this->terms($r['text'])) as $term) {
                $terms[$term][] = $r['id'];
            }
        }
        $themes = array_values(array_filter($themes, fn ($t) => $t['count'] > 0));
        usort($themes, fn ($a, $b) => $b['count'] <=> $a['count']);

        $frequent = [];
        foreach ($terms as $term => $ids) {
            if (count($ids) >= 2) {
                $frequent[] = ['term' => (string) $term, 'count' => count($ids), 'response_ids' => array_slice($ids, 0, 200)];
            }
        }
        // Prefer phrases over single words when counts tie.
        usort($frequent, fn ($a, $b) => [$b['count'], substr_count($b['term'], ' ')] <=> [$a['count'], substr_count($a['term'], ' ')]);

        return [
            'method' => 'keyword-rules',
            'note' => 'Automatic keyword grouping, not AI. Themes are indicative only; read the original responses before drawing conclusions.',
            'total' => count($responses),
            'unthemed' => count(array_filter($responses, fn ($r) => $this->themesFor($r['text']) === [])),
            'themes' => $themes,
            'frequent_terms' => array_slice($frequent, 0, 30),
            'repeated' => $this->repeated($responses),
        ];
    }

    /** Words and two-word phrases, lower-cased, minus stop-words. Works for all three scripts. */
    public function terms(string $text): array
    {
        preg_match_all('/[\p{L}\p{M}\x{200D}]+/u', mb_strtolower($text), $m);
        $words = array_values(array_filter($m[0], fn ($w) => mb_strlen($w) >= 3 && ! in_array($w, self::STOPWORDS, true)));
        $out = $words;
        for ($i = 0; $i < count($words) - 1; $i++) {
            $out[] = $words[$i].' '.$words[$i + 1];
        }

        return $out;
    }

    /** Groups near-identical suggestions (word-set Jaccard similarity ≥ 0.6). */
    private function repeated(array $responses): array
    {
        $items = [];
        foreach (array_slice($responses, 0, 1500) as $r) {
            $set = array_unique(array_filter($this->terms($r['text']), fn ($t) => ! str_contains($t, ' ')));
            if (count($set) >= 2) {
                $items[] = ['id' => $r['id'], 'text' => $r['text'], 'set' => $set];
            }
        }
        $clusters = [];
        foreach ($items as $it) {
            foreach ($clusters as &$c) {
                $inter = count(array_intersect($c['set'], $it['set']));
                $union = count(array_unique(array_merge($c['set'], $it['set'])));
                if ($union && $inter / $union >= 0.6) {
                    $c['response_ids'][] = $it['id'];
                    continue 2;
                }
            }
            unset($c);
            $clusters[] = ['example' => $it['text'], 'set' => $it['set'], 'response_ids' => [$it['id']]];
        }
        $clusters = array_filter($clusters, fn ($c) => count($c['response_ids']) >= 2);
        usort($clusters, fn ($a, $b) => count($b['response_ids']) <=> count($a['response_ids']));

        return array_map(fn ($c) => ['example' => $c['example'], 'count' => count($c['response_ids']), 'response_ids' => $c['response_ids']], array_slice($clusters, 0, 20));
    }
}
