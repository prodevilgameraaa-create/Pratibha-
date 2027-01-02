import shopHeroImg from '../../assets/images/shop_hero_showcase_1798898200716.jpg';
import shopTemplatesImg from '../../assets/images/shop_cat_templates_1798898201617.jpg';
import shopDesignImg from '../../assets/images/shop_cat_design_1798898200966.jpg';
import shopEbooksImg from '../../assets/images/shop_cat_ebooks_1798898201225.jpg';
import shopVideoImg from '../../assets/images/shop_cat_video_1798898201149.jpg';
import shopStudyImg from '../../assets/images/shop_cat_study_1798898201126.jpg';

export const SHOP_HERO_IMAGE = shopHeroImg;

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  'graphic-design': shopDesignImg,
  'social-media-templates': shopDesignImg,
  'website-templates': shopTemplatesImg,
  'website-development': shopTemplatesImg,
  'ebooks-and-digital-guides': shopEbooksImg,
  'writing-services': shopEbooksImg,
  'video-editing': shopVideoImg,
  'study-resources': shopStudyImg,
  'presentations': shopStudyImg,
  'other-digital-products': shopTemplatesImg,
};

export function getCategoryArtwork(slug: string): string | null {
  return CATEGORY_IMAGE_MAP[slug] ?? null;
}

export function getCategoryGradient(slug: string): string {
  switch (slug) {
    case 'graphic-design':
      return 'from-[#161a38] via-[#101830] to-[#081529]';
    case 'website-templates':
      return 'from-[#0d1936] via-[#10142c] to-[#07182b]';
    case 'ebooks-and-digital-guides':
      return 'from-[#151433] via-[#0c1126] to-[#0a1a2c]';
    case 'study-resources':
      return 'from-[#0b1b30] via-[#0e152b] to-[#161736]';
    case 'presentations':
      return 'from-[#111938] via-[#0d1329] to-[#0a1a2d]';
    case 'social-media-templates':
      return 'from-[#1a153a] via-[#11142c] to-[#09182c]';
    case 'video-editing':
      return 'from-[#0a1b31] via-[#0d1327] to-[#171235]';
    case 'writing-services':
      return 'from-[#131730] via-[#0d1124] to-[#091b2b]';
    case 'website-development':
      return 'from-[#0b1a34] via-[#0f1328] to-[#17153a]';
    default:
      return 'from-[#0e1530] via-[#0b1024] to-[#081426]';
  }
}
