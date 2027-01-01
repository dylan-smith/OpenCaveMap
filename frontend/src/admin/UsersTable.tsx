import { useState } from 'react'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import type { AdminUser } from './api'
import { userColumns } from './userColumns'
import { openingSort, sortAfterClick, sortUsers } from './userSort'

type UsersTableProps = {
  users: AdminUser[]
}

// The least that keeps "Active days" on one line: its text (about 74px), the sort arrow beside it (26px) and the cell's
// padding (32px). Any narrower and a label breaks into a line for each word.
const headerMinWidth = 132

// A row for each user, sorted by the header clicked. On a narrow screen the table scrolls sideways.
function UsersTable({ users }: UsersTableProps) {
  const [sort, setSort] = useState(openingSort)

  return (
    <TableContainer>
      <Table size="small" sx={{ whiteSpace: 'nowrap' }}>
        {/* A long label wraps, so a column of small numbers stays narrow. */}
        <TableHead
          sx={{
            whiteSpace: 'normal',
            '& th': { minWidth: headerMinWidth, verticalAlign: 'bottom' },
          }}
        >
          <TableRow>
            {userColumns.map(({ id, label, firstDirection }) => (
              <TableCell
                key={id}
                sortDirection={sort.column === id && sort.direction}
              >
                <TableSortLabel
                  active={sort.column === id}
                  direction={
                    sort.column === id ? sort.direction : firstDirection
                  }
                  onClick={() => setSort(sortAfterClick(sort, id))}
                >
                  {label}
                </TableSortLabel>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {/* Nothing in a user is sure to be unique, and a row holds no state, so its place is its key. */}
          {sortUsers(users, sort).map((user, index) => (
            <TableRow key={index}>
              {userColumns.map(({ id, text }) => (
                <TableCell key={id}>{text(user)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default UsersTable
