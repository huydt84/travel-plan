import { Children } from "react";
import styles from "./MetaList.module.css";

/**
 * Short facts on one line, separated by space instead of punctuation.
 * Uses <bdi>, not <span>, so the features' own `span` rules do not restyle it.
 */
export default function MetaList({ children }) {
  return Children.toArray(children).map((item, index) => (
    <bdi className={styles.item} key={index}>{item}{" "}</bdi>
  ));
}
