import styles from './style.module.scss';
import { translate } from '../../anim';
import { motion } from 'motion/react';
import { config } from '@/data/config';

export default function Footer() {
  return (
    <div className={styles.footer}>
      <ul>
        <motion.li
          custom={[0.3, 0]}
          variants={translate}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          <span>Design &amp; code:</span>{' '}
          <a href={config.credit.repo} target="_blank" rel="noopener">
            {config.credit.author}
          </a>
        </motion.li>
      </ul>
      <ul>
        <motion.li
          custom={[0.3, 0]}
          variants={translate}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          {/* space */}
          <span>Inspired by:</span> Studio Lumio
        </motion.li>
      </ul>
      <ul>
        <motion.li
          custom={[0.3, 0]}
          variants={translate}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          <span>Typography:</span> Space Grotesk, Unbounded
        </motion.li>
      </ul>
      <ul>
        <motion.li
          custom={[0.3, 0]}
          variants={translate}
          initial="initial"
          animate="enter"
          exit="exit"
        >
          <span>Licence:</span> MIT
        </motion.li>
      </ul>
    </div>
  );
}
