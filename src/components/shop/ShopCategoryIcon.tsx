import React from 'react';
import {
  BookOpen,
  Box,
  Code2,
  Film,
  GraduationCap,
  LayoutTemplate,
  Palette,
  PenTool,
  Presentation,
  Share2,
} from 'lucide-react';

export function ShopCategoryIcon({
  iconKey,
  className = 'h-5 w-5',
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case 'palette':
      return <Palette className={className} />;
    case 'layout':
      return <LayoutTemplate className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'presentation':
      return <Presentation className={className} />;
    case 'share':
      return <Share2 className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'code':
      return <Code2 className={className} />;
    default:
      return <Box className={className} />;
  }
}
